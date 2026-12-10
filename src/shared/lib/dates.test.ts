import { formatCalendarDate, parseCalendarDate, todayCalendarDate } from './dates';

const now = new Date(2026, 11, 10, 23, 30);

describe('fechas de calendario', () => {
  it('lee la fecha como local, sin correrse un día', () => {
    const date = parseCalendarDate('2026-12-12');
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(11);
    expect(date.getDate()).toBe(12);
  });

  it('formatea en español sin coma: "sábado 12 de diciembre"', () => {
    expect(formatCalendarDate('2026-12-12', now)).toBe('sábado 12 de diciembre');
    expect(formatCalendarDate('2026-12-11', now)).toBe('viernes 11 de diciembre');
  });

  it('agrega el año si no es el actual', () => {
    expect(formatCalendarDate('2027-01-09', now)).toBe('sábado 9 de enero de 2027');
  });

  it('da la fecha local de hoy', () => {
    expect(todayCalendarDate(now)).toBe('2026-12-10');
    expect(todayCalendarDate(new Date(2027, 0, 5))).toBe('2027-01-05');
  });
});
