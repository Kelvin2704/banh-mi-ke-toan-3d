import { describe, expect, it } from 'vitest';
import {
  estimateDemand,
  simulateMorningSales,
  WEATHER_LIST,
} from './simulation';

describe('Morning Demand & Sales Simulation (Xe Bánh Mì)', () => {
  it('dự đoán nhu cầu giảm khi tăng giá bán và giảm khi trời mưa', () => {
    const sunny = WEATHER_LIST[0];
    const rainy = WEATHER_LIST[3];

    const cheapSunny = estimateDemand(15, sunny);
    const standardSunny = estimateDemand(20, sunny);
    const priceySunny = estimateDemand(30, sunny);
    const standardRainy = estimateDemand(20, rainy);

    expect(cheapSunny.expected).toBeGreaterThan(standardSunny.expected);
    expect(standardSunny.expected).toBeGreaterThan(priceySunny.expected);
    expect(standardSunny.expected).toBeGreaterThan(standardRainy.expected);
    expect(standardSunny.min).toBeLessThanOrEqual(standardSunny.expected);
    expect(standardSunny.max).toBeGreaterThanOrEqual(standardSunny.expected);
  });

  it('không bao giờ bán vượt tồn kho hiện có và tính đúng lượng khách bị lỡ', () => {
    const sunny = WEATHER_LIST[0];
    const smallStock = simulateMorningSales(15, 20, sunny, 1);

    expect(smallStock.totalSold).toBe(15);
    expect(smallStock.missedCustomers).toBeGreaterThan(0);
    expect(smallStock.totalSold + smallStock.missedCustomers).toBe(
      smallStock.totalDemand,
    );
    expect(smallStock.waves).toHaveLength(4);
    expect(
      smallStock.waves.reduce((sum, w) => sum + w.soldQty, 0),
    ).toBe(smallStock.totalSold);
  });

  it('xử lý an toàn khi tủ bánh trống (0 phần tồn kho)', () => {
    const breezy = WEATHER_LIST[1];
    const emptyRun = simulateMorningSales(0, 20, breezy, 2);

    expect(emptyRun.totalSold).toBe(0);
    expect(emptyRun.missedCustomers).toBe(emptyRun.totalDemand);
  });
});
