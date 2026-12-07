import { THEME_KEY, applyTheme, getTheme, setTheme } from './theme';

afterEach(() => { localStorage.removeItem(THEME_KEY); delete document.documentElement.dataset.theme; vi.restoreAllMocks(); });

describe('tema aplikasi', () => {
  it('bawaannya terang, apa pun pengaturan sistem', () => { expect(getTheme()).toBe('light'); });
  it('setTheme menerapkan ke <html> dan mengingatnya', () => {
    setTheme('light');
    expect(document.documentElement.dataset.theme).toBe('light'); expect(localStorage.getItem(THEME_KEY)).toBe('light'); expect(getTheme()).toBe('light');
    setTheme('dark'); expect(document.documentElement.dataset.theme).toBe('dark'); expect(getTheme()).toBe('dark');
  });
  it('nilai simpanan yang aneh dianggap terang', () => { localStorage.setItem(THEME_KEY, 'ungu'); expect(getTheme()).toBe('light'); });
  it('tanpa penyimpanan: tidak melempar galat, tema tetap diterapkan', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('diblokir'); });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('diblokir'); });
    expect(() => setTheme('dark')).not.toThrow(); expect(document.documentElement.dataset.theme).toBe('dark'); expect(getTheme()).toBe('light');
    applyTheme('light');
  });
});
