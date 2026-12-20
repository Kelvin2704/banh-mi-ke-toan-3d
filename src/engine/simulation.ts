/**
 * MÔ PHỎNG NHU CẦU KHÁCH HÀNG XE BÁNH MÌ
 * ---------------------------------------------------------
 * Tính số khách đến mua bánh mì dựa trên thời tiết và giá bán,
 * đồng thời sinh ra các đợt khách sinh động để người chơi cảm nhận
 * nhịp bán hàng buổi sáng thực tế.
 */

export interface WeatherForecast {
  id: 'sunny' | 'breezy' | 'cloudy' | 'rainy';
  label: string;
  emoji: string;
  demandMultiplier: number;
  hint: string;
}

export const WEATHER_LIST: WeatherForecast[] = [
  {
    id: 'sunny',
    label: 'Nắng sớm',
    emoji: '☀️',
    demandMultiplier: 1.15,
    hint: 'Trời đẹp, khách đông (+15% sức mua).',
  },
  {
    id: 'breezy',
    label: 'Mát mẻ',
    emoji: '🌤️',
    demandMultiplier: 1.0,
    hint: 'Trời dễ chịu, sức mua ổn định.',
  },
  {
    id: 'cloudy',
    label: 'Nhiều mây',
    emoji: '⛅',
    demandMultiplier: 0.88,
    hint: 'Trời âm u, khách hơi thưa (-12% sức mua).',
  },
  {
    id: 'rainy',
    label: 'Mưa phùn',
    emoji: '🌧️',
    demandMultiplier: 0.72,
    hint: 'Mưa sáng sớm, vắng khách (-28% sức mua).',
  },
];

export interface CustomerWave {
  timeLabel: string;
  customerGroup: string;
  requestedQty: number;
  soldQty: number;
  missedQty: number;
  comment: string;
}

export interface DaySalesSimulation {
  totalDemand: number;
  totalSold: number;
  missedCustomers: number;
  waves: CustomerWave[];
}

/**
 * Dự đoán khoảng nhu cầu thị trường theo giá bán (hiển thị trước khi mở bán)
 * Giá chuẩn 20k -> nhu cầu cơ bản ~42 ổ trong ngày nắng nhẹ.
 */
export function estimateDemand(
  sellingPrice: number,
  weather: WeatherForecast,
): { min: number; expected: number; max: number } {
  // Độ co giãn giá thực tế: giá rẻ tăng khách, giá cao khách e ngại
  const priceDiff = sellingPrice - 20;
  let baseDemand = 42;
  if (priceDiff <= 0) {
    baseDemand = 42 + Math.abs(priceDiff) * 3.2;
  } else {
    baseDemand = Math.max(8, 42 - priceDiff * 2.8);
  }

  const expected = Math.max(6, Math.round(baseDemand * weather.demandMultiplier));
  const min = Math.max(4, Math.round(expected * 0.88));
  const max = Math.round(expected * 1.12);

  return { min, expected, max };
}

/**
 * Mô phỏng chi tiết 4 khung giờ buổi sáng (6h30 → 10h00).
 * Dùng seed theo ngày + giá để có biến động nhỏ tự nhiên nhưng dễ đoán.
 */
export function simulateMorningSales(
  availableInventory: number,
  sellingPrice: number,
  weather: WeatherForecast,
  daySeed: number,
): DaySalesSimulation {
  const { expected } = estimateDemand(sellingPrice, weather);
  // Biến động nhẹ -3 đến +3 ổ để tạo cảm giác sống động
  const variance = ((daySeed * 7 + sellingPrice * 3) % 7) - 3;
  const totalDemand = Math.max(5, expected + variance);

  const waveSpecs = [
    {
      timeLabel: '06:30',
      customerGroup: 'Cô chú đi tập thể dục',
      share: 0.2,
      happyComment: '“Bánh giòn, pate thơm quá cháu ơi!”',
      priceyComment: '“Bánh ngon nhưng hơi nhỉnh giá chút ha.”',
      soldOutComment: '“Ôi hết bánh rồi à? Mai bác ghé sớm hơn!”',
    },
    {
      timeLabel: '07:15',
      customerGroup: 'Học sinh & sinh viên đi học',
      share: 0.32,
      happyComment: '“Giá sinh viên mà nhiều đồ chua, quá đã!”',
      priceyComment: '“Hơi chát ví nhưng ăn sáng chất lượng thật.”',
      soldOutComment: '“Hết mất tiêu rồi, đành nhịn tới giờ ra chơi...”',
    },
    {
      timeLabel: '08:00',
      customerGroup: 'Nhân viên văn phòng giờ cao điểm',
      share: 0.33,
      happyComment: '“Gói cho anh 4 ổ mang lên công ty nhé!”',
      priceyComment: '“Gói nhanh giùm chị, hơi đắt nhưng tiện đường.”',
      soldOutComment: '“Tiếc quá, cả phòng đang nhờ mua mà hết hàng!”',
    },
    {
      timeLabel: '09:15',
      customerGroup: 'Khách vãng lai & ăn sáng muộn',
      share: 0.15,
      happyComment: '“May quá giờ này vẫn còn bánh nóng giòn!”',
      priceyComment: '“Bánh đầy đặn, đáng đồng tiền bát gạo.”',
      soldOutComment: '“Cháy hàng sớm thế em, mai nhập thêm nha!”',
    },
  ];

  let stockLeft = availableInventory;
  let assignedDemand = 0;
  const waves: CustomerWave[] = [];

  waveSpecs.forEach((spec, idx) => {
    const requestedQty =
      idx === waveSpecs.length - 1
        ? Math.max(1, totalDemand - assignedDemand)
        : Math.max(1, Math.round(totalDemand * spec.share));
    assignedDemand += requestedQty;

    const soldQty = Math.min(stockLeft, requestedQty);
    const missedQty = requestedQty - soldQty;
    stockLeft -= soldQty;

    let comment = spec.happyComment;
    if (soldQty === 0) {
      comment = spec.soldOutComment;
    } else if (sellingPrice >= 25) {
      comment = spec.priceyComment;
    }

    waves.push({
      timeLabel: spec.timeLabel,
      customerGroup: spec.customerGroup,
      requestedQty,
      soldQty,
      missedQty,
      comment,
    });
  });

  const totalSold = waves.reduce((sum, w) => sum + w.soldQty, 0);
  const missedCustomers = waves.reduce((sum, w) => sum + w.missedQty, 0);

  return {
    totalDemand: totalSold + missedCustomers,
    totalSold,
    missedCustomers,
    waves,
  };
}
