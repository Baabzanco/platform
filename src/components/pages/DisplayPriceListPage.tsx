import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Download,
  Moon,
  Search,
  Settings,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { PRODUCT_CATALOG } from '../../data/initialOrders';
import { InventoryItem } from '../../types/inventory';

interface DisplayPriceListPageProps {
  inventoryItems: InventoryItem[];
}

interface PriceLinkConfig {
  inventoryItemId?: string;
  customPrice?: number;
}

type FontSizeOption = 's' | 'm' | 'x' | 'xl' | 'xxl';

const FONT_SIZE_OPTIONS: Array<{
  value: FontSizeOption;
  label: string;
  sublabel: string;
  className: string;
}> = [
  { value: 's', label: 'S', sublabel: 'خیلی کوچک', className: 'text-[9px] leading-tight' },
  { value: 'm', label: 'M', sublabel: 'کوچک', className: 'text-[10.5px] leading-tight' },
  { value: 'x', label: 'X', sublabel: 'متوسط', className: 'text-xs leading-tight' },
  { value: 'xl', label: 'XL', sublabel: 'بزرگ', className: 'text-[13.5px] leading-tight' },
  { value: 'xxl', label: 'XXL', sublabel: 'خیلی بزرگ', className: 'text-[15px] leading-tight' },
];

const FONT_SIZE_CLASS_MAP: Record<FontSizeOption, string> = {
  s: 'text-[9px] leading-tight',
  m: 'text-[10.5px] leading-tight',
  x: 'text-xs leading-tight',
  xl: 'text-[13.5px] leading-tight',
  xxl: 'text-[15px] leading-tight',
};

const toEnglishDigits = (input: string | number): string => {
  const persian = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  const arabic = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  let str = String(input);
  for (let i = 0; i < 10; i++) {
    str = str.replace(new RegExp(persian[i], 'g'), String(i));
    str = str.replace(new RegExp(arabic[i], 'g'), String(i));
  }
  return str;
};

const STORAGE_KEY = 'gol_mohammadi_price_list_links_v1';
const THEME_STORAGE_KEY = 'gol_mohammadi_price_list_theme_v1';
const DARK_LOGO_KEY = 'gol_mohammadi_dark_logo_v1';
const LIGHT_LOGO_KEY = 'gol_mohammadi_light_logo_v1';
const SINGLE_PRICE_KEY = 'gol_mohammadi_single_price_items_v1';
const FONT_SIZE_KEY = 'gol_mohammadi_item_font_sizes_v1';

// Dataset definitions matching the attached price list images
const SHEEP_CATEGORIES = [
  {
    categoryTitle: 'اقلام قصابی گوسفندی',
    items: [
      { name: 'لاشه', hasBarhe: true, hasDoodandan: true, defaultBarhe: 2075, defaultDoodandan: 1735 },
      { name: 'ران معمولی', hasBarhe: true, hasDoodandan: true, defaultBarhe: 2500, defaultDoodandan: 1910 },
      { name: 'ران ممتاز', hasBarhe: true, hasDoodandan: true, defaultBarhe: 2640, defaultDoodandan: 2030 },
      { name: 'سردست معمولی با دنده', hasBarhe: true, hasDoodandan: true, defaultBarhe: 0, defaultDoodandan: 1785 },
      { name: 'کدفست ممتاز', hasBarhe: true, hasDoodandan: true, defaultBarhe: 2570, defaultDoodandan: 1905 },
      { name: 'دنبه', hasBarhe: true, hasDoodandan: true, defaultBarhe: 940, defaultDoodandan: 0 },
    ],
  },
  {
    categoryTitle: 'اقلام کوبیده و راسته گوسفندی',
    items: [
      { name: 'خرده راسته با شاهپسند', hasBarhe: true, hasDoodandan: true, defaultBarhe: 2020, defaultDoodandan: 1915 },
      { name: 'رودستی', hasBarhe: true, hasDoodandan: true, defaultBarhe: 1929, defaultDoodandan: 1829 },
      { name: 'دست قلوه‌گاه بدون استخوان دو دندان معمولی', hasBarhe: true, hasDoodandan: true, defaultBarhe: 0, defaultDoodandan: 1755 },
      { name: 'قلوه‌گاه تک‌پر', hasBarhe: true, hasDoodandan: true, defaultBarhe: 1525, defaultDoodandan: 1455 },
      { name: 'قلوه‌گاه با خرده', hasBarhe: true, hasDoodandan: true, defaultBarhe: 1475, defaultDoodandan: 1420 },
      { name: 'خرده بدن', hasBarhe: true, hasDoodandan: true, defaultBarhe: 970, defaultDoodandan: 0 },
      { name: 'شهله گوسفندی', hasBarhe: true, hasDoodandan: true, defaultBarhe: 720, defaultDoodandan: 0 },
      { name: 'راسته با استخوان', hasBarhe: true, hasDoodandan: true, defaultBarhe: 2150, defaultDoodandan: 2010 },
      { name: 'راسته ممتاز با دور 2 تکه', hasBarhe: true, hasDoodandan: true, defaultBarhe: 3530, defaultDoodandan: 3370 },
      { name: 'راسته مغز 1 تکه', hasBarhe: true, hasDoodandan: true, defaultBarhe: 4260, defaultDoodandan: 4035 },
      { name: 'فیله مغز بدون نخ', hasBarhe: true, hasDoodandan: true, defaultBarhe: 3880, defaultDoodandan: 3730 },
      { name: 'شیشلیک تک‌بند و دو بند', hasBarhe: true, hasDoodandan: true, defaultBarhe: 3780, defaultDoodandan: 0 },
      { name: 'شیشلیک تک‌بند', hasBarhe: true, hasDoodandan: true, defaultBarhe: 3880, defaultDoodandan: 0 },
    ],
  },
  {
    categoryTitle: 'اقلام خورشتی، گردن، ماهیچه',
    items: [
      { name: 'خورشتی لخم ران', hasBarhe: true, hasDoodandan: true, defaultBarhe: 3400, defaultDoodandan: 2320 },
      { name: 'خورشتی گل کدفست لخم بدون استخوان', hasBarhe: true, hasDoodandan: true, defaultBarhe: 3400, defaultDoodandan: 2120 },
      { name: 'کدفست ممتاز بدون استخوان دو دندان', hasBarhe: true, hasDoodandan: true, defaultBarhe: 0, defaultDoodandan: 1990 },
      { name: 'ماهیچه مشهدی سایز', hasBarhe: true, hasDoodandan: true, defaultBarhe: 2760, defaultDoodandan: 1940 },
      { name: 'ماهیچه ران', hasBarhe: true, hasDoodandan: true, defaultBarhe: 2760, defaultDoodandan: 1890 },
      { name: 'ماهیچه ران بدون سر قلم', hasBarhe: true, hasDoodandan: true, defaultBarhe: 2865, defaultDoodandan: 1950 },
      { name: 'گردن معمولی با دور سایز 1700 تا 2500', hasBarhe: true, hasDoodandan: true, defaultBarhe: 2035, defaultDoodandan: 1705 },
      { name: 'گردن بدون دور سایز شده', hasBarhe: true, hasDoodandan: true, defaultBarhe: 2255, defaultDoodandan: 1800 },
      { name: 'گردن بدون دور سایز بدون گیسک و مغز حرام', hasBarhe: true, hasDoodandan: true, defaultBarhe: 2355, defaultDoodandan: 1900 },
      { name: 'گردن اسلایسی', hasBarhe: true, hasDoodandan: true, defaultBarhe: 0, defaultDoodandan: 1555 },
    ],
  },
];

const BEEF_ITEMS = [
  { name: 'ران بدون استخوان ممتاز گوساله', defaultPrice: 1970 },
  { name: 'ران مغز شده گوساله', defaultPrice: 2170 },
  { name: 'سردست با گردن بدون استخوان ممتاز گوساله', defaultPrice: 1860 },
  { name: 'سردست بدون گردن بدون استخوان ممتاز گوساله', defaultPrice: 1870 },
  { name: 'سردست بدون گردن بدون استخوان سوپر ممتاز گوساله', defaultPrice: 1970 },
  { name: 'کدفست بدون استخوان ممتاز گوساله', defaultPrice: 1940 },
  { name: 'سر سینه معمولی گوساله', defaultPrice: 1890 },
  { name: 'سر سینه مغز شده گوساله', defaultPrice: 2040 },
  { name: 'گردن بدون استخوان ممتاز گوساله', defaultPrice: 1860 },
  { name: 'ماهیچه مغز شده گوساله', defaultPrice: 2170 },
  { name: 'قلوه‌گاه بدون استخوان ممتاز گوساله', defaultPrice: 1580 },
  { name: 'توپوز خالی گوساله', defaultPrice: 1780 },
  { name: 'خرده راسته بدون توپوز گوساله', defaultPrice: 1640 },
  { name: 'راسته مغز گوساله', defaultPrice: 2320 },
  { name: 'فیله مغز گوساله سایز 900 تا 1200', defaultPrice: 3500 },
  { name: 'فیله مغز گوساله سایز 1200 تا 1600', defaultPrice: 3550 },
  { name: 'فیله مغز گوساله سایز 1600 گرم به بالا', defaultPrice: 3600 },
  { name: 'خرده بدن گوساله', defaultPrice: 1079 },
  { name: 'چربی بدن گوساله (شهله)', defaultPrice: 530 },
  { name: 'قلم گوساله برش خورده', defaultPrice: 410 },
];

const CHICKEN_ITEMS = [
  { name: 'شنیسل سینه استیکی ممتاز', defaultPrice: 825 },
  { name: 'ران با پوست بدون کمر ممتاز', defaultPrice: 445 },
  { name: 'ران بدون پوست بدون کمر ممتاز', defaultPrice: 470 },
  { name: 'بال بازو سه تکه', defaultPrice: 440 },
  { name: 'بال بازو بدون نوک دو تکه', defaultPrice: 465 },
];

export const DisplayPriceListPage: React.FC<DisplayPriceListPageProps> = ({
  inventoryItems,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const darkFileRef = useRef<HTMLInputElement>(null);
  const lightFileRef = useRef<HTMLInputElement>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [darkLogo, setDarkLogo] = useState<string | null>(() => {
    try {
      return localStorage.getItem(DARK_LOGO_KEY);
    } catch {
      return null;
    }
  });

  const [lightLogo, setLightLogo] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LIGHT_LOGO_KEY);
    } catch {
      return null;
    }
  });

  const [links, setLinks] = useState<Record<string, PriceLinkConfig>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [singlePriceItems, setSinglePriceItems] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(SINGLE_PRICE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [itemFontSizes, setItemFontSizes] = useState<Record<string, FontSizeOption>>(() => {
    try {
      const saved = localStorage.getItem(FONT_SIZE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Modal State for linking price cell
  const [activeCellKey, setActiveCellKey] = useState<string | null>(null);
  // Modal State for item configuration (font size + single price toggle)
  const [activeItemConfig, setActiveItemConfig] = useState<{
    itemKey: string;
    itemName: string;
    isSheep: boolean;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [customPriceInput, setCustomPriceInput] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(links));
    } catch {
      // ignore
    }
  }, [links]);

  useEffect(() => {
    try {
      localStorage.setItem(SINGLE_PRICE_KEY, JSON.stringify(singlePriceItems));
    } catch {
      // ignore
    }
  }, [singlePriceItems]);

  useEffect(() => {
    try {
      localStorage.setItem(FONT_SIZE_KEY, JSON.stringify(itemFontSizes));
    } catch {
      // ignore
    }
  }, [itemFontSizes]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      if (darkLogo) localStorage.setItem(DARK_LOGO_KEY, darkLogo);
      else localStorage.removeItem(DARK_LOGO_KEY);
    } catch {
      // ignore
    }
  }, [darkLogo]);

  useEffect(() => {
    try {
      if (lightLogo) localStorage.setItem(LIGHT_LOGO_KEY, lightLogo);
      else localStorage.removeItem(LIGHT_LOGO_KEY);
    } catch {
      // ignore
    }
  }, [lightLogo]);

  const handleUploadLogo = (
    mode: 'dark' | 'light',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const res = ev.target?.result as string;
      if (res) {
        if (mode === 'dark') setDarkLogo(res);
        else setLightLogo(res);
      }
    };
    reader.readAsDataURL(file);
  };

  // Combined catalog items for picker
  const catalogPickerOptions = useMemo(() => {
    const list: Array<{ id?: string; name: string; price: number }> = [];
    const seen = new Set<string>();

    for (const inv of inventoryItems) {
      if (!seen.has(inv.name)) {
        seen.add(inv.name);
        list.push({ id: inv.id, name: inv.name, price: inv.price });
      }
    }
    for (const prod of PRODUCT_CATALOG) {
      if (!seen.has(prod.name)) {
        seen.add(prod.name);
        list.push({ name: prod.name, price: prod.defaultUnitPrice });
      }
    }
    return list;
  }, [inventoryItems]);

  const filteredPickerOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return catalogPickerOptions;
    return catalogPickerOptions.filter((opt) =>
      opt.name.toLowerCase().includes(q)
    );
  }, [catalogPickerOptions, searchQuery]);

  const getResolvedPrice = (cellKey: string, defaultFallback: number): number => {
    const config = links[cellKey];
    if (!config) return defaultFallback;

    if (config.customPrice !== undefined && Number.isFinite(config.customPrice)) {
      return config.customPrice >= 100000
        ? Math.round(config.customPrice / 10000)
        : config.customPrice;
    }

    if (config.inventoryItemId) {
      const matchedInv = inventoryItems.find(
        (i) => i.id === config.inventoryItemId
      );
      if (matchedInv) {
        return Math.round(matchedInv.price / 10000);
      }
    }

    const matchedCatalog = catalogPickerOptions.find(
      (c) => c.id === config.inventoryItemId || c.name === config.inventoryItemId
    );
    if (matchedCatalog) {
      return Math.round(matchedCatalog.price / 10000);
    }

    return defaultFallback;
  };

  const handleSelectLink = (inventoryItemId?: string, customVal?: number) => {
    if (!activeCellKey) return;
    setLinks((prev) => ({
      ...prev,
      [activeCellKey]: {
        inventoryItemId,
        customPrice: customVal,
      },
    }));
    setActiveCellKey(null);
    setSearchQuery('');
    setCustomPriceInput('');
  };

  const handleDownloadPng = async () => {
    if (!containerRef.current) return;
    setIsExporting(true);
    try {
      const node = containerRef.current;
      const clone = node.cloneNode(true) as HTMLElement;
      clone.querySelectorAll('.no-print').forEach((el) => el.remove());
      clone.style.width = '800px';
      clone.style.position = 'absolute';
      clone.style.left = '-9999px';
      clone.style.top = '0';
      document.body.appendChild(clone);

      const htmlContent = clone.outerHTML;
      document.body.removeChild(clone);

      const targetHeight = node.scrollHeight || 1400;
      const svgString = `
        <svg xmlns="http://www.w3.org/2000/svg" width="800" height="${targetHeight}">
          <foreignObject width="100%" height="100%">
            <div xmlns="http://www.w3.org/1999/xhtml" style="direction: rtl; font-family: sans-serif;">
              ${htmlContent}
            </div>
          </foreignObject>
        </svg>
      `;

      const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();

      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 1600; // 2x scale for crisp quality
        canvas.height = targetHeight * 2;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setIsExporting(false);
          alert('خطا در ایجاد بوم تصویر.');
          return;
        }

        ctx.fillStyle = theme === 'dark' ? '#09353d' : '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.download = `لیست_قیمت_پروتئین_گل_محمدی_${theme === 'dark' ? 'دارک' : 'لایت'}.png`;
        link.href = pngUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        setIsExporting(false);
      };

      img.onerror = (e) => {
        console.error('SVG image load error:', e);
        setIsExporting(false);
        alert('خطا در تبدیل تصویر. لطفاً مجدداً تلاش کنید.');
      };

      img.src = url;
    } catch (err) {
      console.error('PNG export failed:', err);
      setIsExporting(false);
      alert('خطا در خروجی گرفتن تصویر.');
    }
  };

  const activeLogo = theme === 'dark' ? darkLogo : lightLogo;

  return (
    <div className="flex flex-col gap-4 w-full">
      {/* Top Toolbar */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="font-bold text-slate-900 text-sm sm:text-base">
            لیست نمایشی قیمت (ویژه اشتراک و خروجی تصویر)
          </h1>
          <span className="text-xs text-slate-500 hidden md:inline">
            (با قابلیت تنظیم اقلام تک‌نرخی و آپلود لوگو)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Logo Upload Buttons */}
          <input
            ref={darkFileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleUploadLogo('dark', e)}
          />
          <input
            ref={lightFileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleUploadLogo('light', e)}
          />

          <button
            type="button"
            onClick={() => darkFileRef.current?.click()}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-slate-700 text-xs font-bold hover:bg-slate-100 inline-flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>آپلود لوگوی دارک</span>
          </button>

          {darkLogo && (
            <button
              type="button"
              onClick={() => setDarkLogo(null)}
              className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
              title="حذف لوگوی دارک"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => lightFileRef.current?.click()}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-slate-700 text-xs font-bold hover:bg-slate-100 inline-flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>آپلود لوگوی لایت</span>
          </button>

          {lightLogo && (
            <button
              type="button"
              onClick={() => setLightLogo(null)}
              className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
              title="حذف لوگوی لایت"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                theme === 'dark'
                  ? 'bg-[#0b3b42] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>دارک (استایل 1)</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                theme === 'light'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>لایت (استایل 2)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f5864] text-white hover:bg-[#0b434d] text-xs font-bold transition-colors shadow-xs disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{isExporting ? 'در حال ساخت تصویر...' : 'دانلود خروجی PNG'}</span>
          </button>
        </div>
      </div>

      {/* Render Area for PNG Export */}
      <div className="overflow-x-auto pb-4">
        <div
          ref={containerRef}
          dir="rtl"
          className={`w-[800px] mx-auto p-6 sm:p-8 flex flex-col gap-6 font-sans select-none transition-colors ${
            theme === 'dark'
              ? 'bg-[#09353d] text-white'
              : 'bg-white text-slate-900 border border-slate-300'
          }`}
          style={{ minWidth: '800px' }}
        >
          {/* Header Banner */}
          <div
            className={`rounded-2xl p-4 flex items-center justify-between border ${
              theme === 'dark'
                ? 'bg-[#0c444f] border-[#155a68]'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            {/* RIGHT SIDE: Logo */}
            <div className="flex items-center gap-2">
              {activeLogo ? (
                <div className="h-20 flex items-center justify-center shrink-0">
                  <img
                    src={activeLogo}
                    alt="لوگوی شرکت"
                    className="h-20 w-auto object-contain"
                  />
                </div>
              ) : (
                <div className="h-20 px-3 bg-white/10 rounded-xl text-white flex items-center justify-center font-black text-xs shrink-0">
                  پروتئین گل‌محمدی
                </div>
              )}
            </div>

            {/* CENTER: Title */}
            <div className="text-center space-y-1">
              <h2 className="text-lg sm:text-xl font-black tracking-tight">
                لیست قیمت شرکت <span className="text-pink-400">پروتئین گل محمدی</span>
              </h2>
              <p
                className={`text-[11px] ${
                  theme === 'dark' ? 'text-white/70' : 'text-slate-500'
                }`}
              >
                (دامداری، کشتار و پخش گوشت)
              </p>
            </div>

            {/* LEFT SIDE: Date */}
            <div className="flex items-center gap-2">
              <span
                className={`text-[11px] font-bold px-3 py-1.5 rounded-lg border ${
                  theme === 'dark'
                    ? 'bg-[#072e35] text-white/90 border-[#155a68]'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                تاریخ: <span dir="ltr">1405/09/30</span>
              </span>
            </div>
          </div>

          {/* Two Main Columns Container */}
          <div className="grid grid-cols-2 gap-5 items-stretch">
            {/* RIGHT COLUMN: اقلام گوسفندی */}
            <div
              className={`rounded-2xl p-3.5 flex flex-col justify-between gap-4 border h-full ${
                theme === 'dark'
                  ? 'bg-[#0b404b] border-[#185c6a]'
                  : 'bg-slate-50/80 border-slate-300'
              }`}
            >
              <div className="text-center py-2 bg-pink-700 text-white rounded-xl font-bold text-sm tracking-wide shadow-xs">
                اقلام گوسفندی
              </div>

              {SHEEP_CATEGORIES.map((cat, catIdx) => (
                <div key={cat.categoryTitle} className="flex flex-col gap-2">
                  {/* Subcategory Header */}
                  <div className="bg-pink-600/90 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center justify-between gap-1.5">
                    <span>{cat.categoryTitle}</span>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold shrink-0">
                      <span className="w-[52px] text-center">بره</span>
                      <span className="w-[52px] text-center">دودندان</span>
                    </div>
                  </div>

                  {/* Items Table / List */}
                  <div className="flex flex-col gap-1.5">
                    {cat.items.map((item, itemIdx) => {
                      const itemKey = `sheep_${catIdx}_${itemIdx}`;
                      const isSingle = Boolean(singlePriceItems[itemKey]);
                      const fontSizeKey = itemFontSizes[itemKey] || 'x';
                      const fontSizeClass = FONT_SIZE_CLASS_MAP[fontSizeKey];

                      const barheKey = `${itemKey}_barhe`;
                      const doodandanKey = `${itemKey}_doodandan`;
                      const singleKey = `${itemKey}_single`;

                      const barhePrice = item.hasBarhe && item.defaultBarhe > 0
                        ? getResolvedPrice(barheKey, item.defaultBarhe)
                        : null;
                      const doodandanPrice = item.hasDoodandan && item.defaultDoodandan > 0
                        ? getResolvedPrice(doodandanKey, item.defaultDoodandan)
                        : null;
                      const singlePrice = getResolvedPrice(
                        singleKey,
                        item.defaultBarhe > 0 ? item.defaultBarhe : item.defaultDoodandan
                      );

                      return (
                        <div
                          key={item.name}
                          className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl border text-xs ${
                            theme === 'dark'
                              ? 'bg-[#0f4d5a] border-[#1a6575] text-white'
                              : 'bg-white border-slate-300 text-slate-800'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setActiveItemConfig({
                                itemKey,
                                itemName: item.name,
                                isSheep: true,
                              })
                            }
                            title="کلیک برای تنظیمات سایز فونت و تک‌نرخی"
                            className="font-bold flex-1 min-w-0 text-right hover:text-pink-300 transition-colors inline-flex items-center gap-1 group cursor-pointer"
                          >
                            <span className={`whitespace-normal break-words ${fontSizeClass}`}>
                              {toEnglishDigits(item.name)}
                            </span>
                            <Settings className="w-3 h-3 text-white/40 group-hover:text-pink-300 shrink-0 hidden group-hover:inline-block no-print" />
                          </button>

                          {isSingle ? (
                            <div className="shrink-0 tabular-nums">
                              <button
                                type="button"
                                onClick={() => setActiveCellKey(singleKey)}
                                title="کلیک برای تغییر قیمت تک‌نرخی"
                                className={`w-[110px] h-8 rounded-lg font-bold text-xs flex items-center justify-center transition-all cursor-pointer ${
                                  theme === 'dark'
                                    ? 'bg-[#072e35] text-pink-300 hover:bg-[#052127] border border-pink-500/40'
                                    : 'bg-slate-100 text-pink-700 hover:bg-slate-200 border border-pink-300'
                                }`}
                              >
                                {singlePrice > 0 ? toEnglishDigits(singlePrice) : '-'}
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                              {/* Barhe Price Cell */}
                              {item.hasBarhe ? (
                                <button
                                  type="button"
                                  onClick={() => setActiveCellKey(barheKey)}
                                  title="کلیک برای تغییر یا اتصال قیمت بره"
                                  className={`w-[52px] h-8 rounded-lg font-bold text-xs flex items-center justify-center transition-all cursor-pointer ${
                                    theme === 'dark'
                                      ? 'bg-[#072e35] text-pink-300 hover:bg-[#052127] border border-pink-500/40'
                                      : 'bg-slate-100 text-pink-700 hover:bg-slate-200 border border-pink-300'
                                  }`}
                                >
                                  {barhePrice !== null && barhePrice > 0
                                    ? toEnglishDigits(barhePrice)
                                    : '-'}
                                </button>
                              ) : (
                                <span className="w-[52px] text-center text-slate-400">-</span>
                              )}

                              {/* Doodandan Price Cell */}
                              {item.hasDoodandan ? (
                                <button
                                  type="button"
                                  onClick={() => setActiveCellKey(doodandanKey)}
                                  title="کلیک برای تغییر یا اتصال قیمت دودندان"
                                  className={`w-[52px] h-8 rounded-lg font-bold text-xs flex items-center justify-center transition-all cursor-pointer ${
                                    theme === 'dark'
                                      ? 'bg-[#072e35] text-pink-300 hover:bg-[#052127] border border-pink-500/40'
                                      : 'bg-slate-100 text-pink-700 hover:bg-slate-200 border border-pink-300'
                                  }`}
                                >
                                  {doodandanPrice !== null && doodandanPrice > 0
                                    ? toEnglishDigits(doodandanPrice)
                                    : '-'}
                                </button>
                              ) : (
                                <span className="w-[52px] text-center text-slate-400">-</span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* LEFT COLUMN: اقلام گوساله جوانه & اقلام مرغ */}
            <div className="h-full flex flex-col justify-between gap-5">
              {/* Top: اقلام گوساله جوانه */}
              <div
                className={`rounded-2xl p-3.5 flex flex-col justify-between gap-3 border flex-1 ${
                  theme === 'dark'
                    ? 'bg-[#0b404b] border-[#185c6a]'
                    : 'bg-slate-50/80 border-slate-300'
                }`}
              >
                <div className="text-center py-2 bg-[#082a32] text-white rounded-xl font-bold text-sm tracking-wide shadow-xs border border-[#165663]">
                  اقلام گوساله جوانه
                </div>

                <div className="flex flex-col justify-around gap-1.5 flex-1">
                  {BEEF_ITEMS.map((item, itemIdx) => {
                    const itemKey = `beef_${itemIdx}`;
                    const cellKey = `${itemKey}_price`;
                    const price = getResolvedPrice(cellKey, item.defaultPrice);
                    const fontSizeKey = itemFontSizes[itemKey] || 'x';
                    const fontSizeClass = FONT_SIZE_CLASS_MAP[fontSizeKey];

                    return (
                      <div
                        key={item.name}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-xs ${
                          theme === 'dark'
                            ? 'bg-[#0f4d5a] border-[#1a6575] text-white'
                            : 'bg-white border-slate-300 text-slate-800'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setActiveItemConfig({
                              itemKey,
                              itemName: item.name,
                              isSheep: false,
                            })
                          }
                          title="کلیک برای تنظیمات سایز فونت"
                          className="font-bold flex-1 min-w-0 text-right hover:text-cyan-300 transition-colors inline-flex items-center gap-1 group cursor-pointer"
                        >
                          <span className={`whitespace-normal break-words ${fontSizeClass}`}>
                            {toEnglishDigits(item.name)}
                          </span>
                          <Settings className="w-3 h-3 text-white/40 group-hover:text-cyan-300 shrink-0 hidden group-hover:inline-block no-print" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveCellKey(cellKey)}
                          title="کلیک برای اتصال یا ویرایش قیمت گوساله"
                          className={`w-16 h-8 rounded-lg font-bold text-xs flex items-center justify-center transition-all shrink-0 tabular-nums cursor-pointer ${
                            theme === 'dark'
                              ? 'bg-[#072e35] text-cyan-300 hover:bg-[#052127] border border-cyan-500/40'
                              : 'bg-slate-100 text-[#0f5864] hover:bg-slate-200 border border-slate-300'
                          }`}
                        >
                          {toEnglishDigits(price)}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bottom: اقلام مرغ */}
              <div
                className={`rounded-2xl p-3.5 flex flex-col justify-between gap-3 border ${
                  theme === 'dark'
                    ? 'bg-[#0b404b] border-[#185c6a]'
                    : 'bg-slate-50/80 border-slate-300'
                }`}
              >
                <div className="text-center py-2 bg-[#082a32] text-white rounded-xl font-bold text-sm tracking-wide shadow-xs border border-[#165663]">
                  اقلام مرغ
                </div>

                <div className="flex flex-col justify-around gap-1.5">
                  {CHICKEN_ITEMS.map((item, itemIdx) => {
                    const itemKey = `chicken_${itemIdx}`;
                    const cellKey = `${itemKey}_price`;
                    const price = getResolvedPrice(cellKey, item.defaultPrice);
                    const fontSizeKey = itemFontSizes[itemKey] || 'x';
                    const fontSizeClass = FONT_SIZE_CLASS_MAP[fontSizeKey];

                    return (
                      <div
                        key={item.name}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-xs ${
                          theme === 'dark'
                            ? 'bg-[#0f4d5a] border-[#1a6575] text-white'
                            : 'bg-white border-slate-300 text-slate-800'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setActiveItemConfig({
                              itemKey,
                              itemName: item.name,
                              isSheep: false,
                            })
                          }
                          title="کلیک برای تنظیمات سایز فونت"
                          className="font-bold flex-1 min-w-0 text-right hover:text-cyan-300 transition-colors inline-flex items-center gap-1 group cursor-pointer"
                        >
                          <span className={`whitespace-normal break-words ${fontSizeClass}`}>
                            {toEnglishDigits(item.name)}
                          </span>
                          <Settings className="w-3 h-3 text-white/40 group-hover:text-cyan-300 shrink-0 hidden group-hover:inline-block no-print" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveCellKey(cellKey)}
                          title="کلیک برای اتصال یا ویرایش قیمت مرغ"
                          className={`w-16 h-8 rounded-lg font-bold text-xs flex items-center justify-center transition-all shrink-0 tabular-nums cursor-pointer ${
                            theme === 'dark'
                              ? 'bg-[#072e35] text-cyan-300 hover:bg-[#052127] border border-cyan-500/40'
                              : 'bg-slate-100 text-[#0f5864] hover:bg-slate-200 border border-slate-300'
                          }`}
                        >
                          {toEnglishDigits(price)}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Footer Banner */}
          <div
            className={`rounded-2xl p-4 flex items-center justify-between border text-sm font-bold ${
              theme === 'dark'
                ? 'bg-[#0c444f] border-[#155a68] text-white'
                : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}
          >
            <div className="text-pink-400 font-black tracking-wider" dir="ltr">
              021-37959000
            </div>
            <div>تماس با خط ویژه:</div>
            <div className="text-emerald-400">پاسخگویی از ساعت 9 الی 17</div>
          </div>
        </div>
      </div>

      {/* Item Settings Modal (Font Size & Single Price Toggle) */}
      {activeItemConfig && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActiveItemConfig(null)}
        >
          <div
            className="bg-white w-full max-w-sm rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0f5864] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">تنظیمات قلم کالا</h3>
              <button
                type="button"
                onClick={() => setActiveItemConfig(null)}
                aria-label="بستن مودال"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500 mb-1">پیش‌نمایش عنوان محصول:</div>
                <div
                  className={`font-bold text-slate-900 ${
                    FONT_SIZE_CLASS_MAP[itemFontSizes[activeItemConfig.itemKey] || 'x']
                  }`}
                >
                  {toEnglishDigits(activeItemConfig.itemName)}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  اندازه فونت عنوان محصول
                </label>
                <div className="grid grid-cols-5 gap-1.5" dir="ltr">
                  {FONT_SIZE_OPTIONS.map((opt) => {
                    const currentSize = itemFontSizes[activeItemConfig.itemKey] || 'x';
                    const isSelected = currentSize === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setItemFontSizes((prev) => ({
                            ...prev,
                            [activeItemConfig.itemKey]: opt.value,
                          }))
                        }
                        className={`py-2 px-1 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                          isSelected
                            ? 'bg-[#0f5864] text-white border-[#0f5864] shadow-xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <span className="text-xs font-black tracking-wide">{opt.label}</span>
                        <span
                          className={`text-[9px] ${
                            isSelected ? 'text-white/80' : 'text-slate-400'
                          }`}
                          dir="rtl"
                        >
                          {opt.sublabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeItemConfig.isSheep && (
                <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer hover:bg-slate-100 transition-colors">
                  <input
                    type="checkbox"
                    checked={Boolean(singlePriceItems[activeItemConfig.itemKey])}
                    onChange={(e) => {
                      setSinglePriceItems((prev) => ({
                        ...prev,
                        [activeItemConfig.itemKey]: e.target.checked,
                      }));
                    }}
                    className="w-4 h-4 text-[#0f5864] rounded border-slate-300 focus:ring-[#0f5864]"
                  />
                  <span className="text-xs font-bold text-slate-800">
                    تک‌نرخی (فقط یک ستون قیمت واحد با عرض کشیده)
                  </span>
                </label>
              )}

              <button
                type="button"
                onClick={() => setActiveItemConfig(null)}
                className="w-full py-2.5 rounded-xl bg-[#0f5864] text-white text-xs font-bold hover:bg-[#0b434d]"
              >
                تایید و بستن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Item Linking Modal */}
      {activeCellKey && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActiveCellKey(null)}
        >
          <div
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0f5864] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">
                اتصال قیمت به موجودی انبار / کاتالوگ یا ورود دستی
              </h3>
              <button
                type="button"
                onClick={() => setActiveCellKey(null)}
                aria-label="بستن مودال"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 flex flex-col gap-4 overflow-y-auto">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  ورود قیمت دستی (ریال / واحد)
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={customPriceInput}
                    onChange={(e) => setCustomPriceInput(e.target.value)}
                    placeholder="مثلاً: 2500"
                    className="flex-1 h-10 px-3 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const p = parseInt(customPriceInput, 10);
                      if (Number.isFinite(p) && p > 0) {
                        handleSelectLink(undefined, p);
                      }
                    }}
                    className="px-4 py-2 rounded-lg bg-[#0f5864] text-white text-xs font-bold hover:bg-[#0b434d]"
                  >
                    ثبت قیمت دستی
                  </button>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3 space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  جستجو و اتصال به کالای موجود در انبار / لیست اقلام:
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="جستجوی نام کالا..."
                    className="w-full h-10 pr-9 pl-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#0f5864]"
                  />
                </div>

                <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
                  <button
                    type="button"
                    onClick={() => handleSelectLink(undefined, undefined)}
                    className="w-full px-3 py-2.5 text-right text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center justify-between"
                  >
                    <span>حذف اتصال (بازگشت به قیمت پیش‌فرض)</span>
                  </button>

                  {filteredPickerOptions.map((opt) => (
                    <button
                      key={opt.id ?? opt.name}
                      type="button"
                      onClick={() => handleSelectLink(opt.id ?? opt.name, undefined)}
                      className="w-full px-3 py-2.5 text-right text-xs flex items-center justify-between hover:bg-slate-50 transition-colors"
                    >
                      <span className="font-bold text-slate-800">{toEnglishDigits(opt.name)}</span>
                      <span className="tabular-nums text-[#0f5864] font-semibold">
                        {toEnglishDigits(opt.price)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
