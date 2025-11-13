// ==UserScript==
// @name         Product Data Widget — horizontal CSV
// @namespace    alexcrystal.tools
// @version      4.2
// @description  Кнопка "Данные товара" → парсинг .props_table → горизонтальная таблица + CSV/TSV
// @match        *://*/*
// @run-at       document-end
// @grant        GM_setClipboard
// @grant        GM_getValue
// @grant        GM_setValue
// @updateURL    https://raw.githubusercontent.com/crococrystal/Products-Parser/main/navigator-parser.js
// @downloadURL  https://raw.githubusercontent.com/crococrystal/Products-Parser/main/navigator-parser.js
// ==/UserScript==

(() => {
  'use strict';
  if (window.__PDW_INIT__) return;
  window.__PDW_INIT__ = true;

  // ---------- СЛОВАРЬ (RU → field,type) ----------
  const RAW = [
    // Размеры изделия (float4)
    ['Высота изделия, мм', 'height_min_mm', 'float4'],
    ['Длина изделия, мм', 'length_min_mm', 'float4'],
    ['Ширина изделия, мм', 'width_min_mm', 'float4'],
    ['Толщина изделия, мм', 'thickness_mm', 'float4'],
    ['Толщина борта мойки, мм', 'sink_rim_thickness_mm', 'float4'],

    // Размеры индивидуальной упаковки (float4, одинаковое поле)
    ['Высота индивидуальной упаковки, см', 'unit_package_height_cm', 'float4'],
    ['Высота упаковки, см', 'unit_package_height_cm', 'float4'],
    ['Длина индивидуальной упаковки, см', 'unit_package_length_cm', 'float4'],
    ['Длина упаковки, см', 'unit_package_length_cm', 'float4'],
    ['Ширина индивидуальной упаковки, см', 'unit_package_width_cm', 'float4'],
    ['Ширина упаковки, см', 'unit_package_width_cm', 'float4'],

    // Размеры излива (float4)
    ['Высота излива, мм', 'spout_height_mm', 'float4'],
    ['Длина излива, мм', 'spout_length_mm', 'float4'],

    // Прочие размеры и вес (float4)
    ['Длина подводки, мм', 'supply_hose_length_mm', 'float4'],
    ['Вес, кг', 'gross_weight_kg', 'float4'],
    ['Объем м3', 'volume_m3', 'float4'],

    // Подводка и смеситель
    ['Стандарт подводки', 'supply_standard', 'text'],
    ['Тип подводки', 'supply_type', 'text'],
    ['Размер картриджа смесителя', 'faucet_cartridge_size_mm', 'text'],
    ['Установка смесителя', 'faucet_installation', 'text'],

    // Булевы значения
    ['Водоотталкивающее покрытие', 'water_repellent_coating', 'bool'],
    ['Вращение излива', 'spout_rotation', 'bool'],
    ['Встроенный кран для питьевой воды', 'built_in_drinking_water_faucet', 'bool'],
    ['Телескопический', 'telescopic', 'bool'],
    ['Дивертор', 'diverter', 'bool'],

    // Количественные значения (int2, numeric)
    ['Количество единиц в упаковке', 'package_quantity', 'int2'],
    ['Количество единиц в коробке', 'pcs_per_box', 'int2'],
    ['Код ТН ВЭД ЕАЭС товара', 'hs_code', 'numeric'],

    // Штрихкоды (text, одинаковое поле)
    ['Штрихкод на одну ТМЦ', 'barcode', 'text'],
    ['Штрихкод', 'barcode', 'text'],
    ['Штрихкод транспортной упаковки', 'package_barcode', 'text'],

    // Монтаж и крепление
    ['Метод крепления', 'installation', 'text'],
    ['Монтаж', 'installation', 'text'],
    ['Отверстия для монтажа', 'mounting_holes', 'text'],
    ['Размер отверстия для монтажа, мм', 'mounting_hole_size_mm', 'float4'],

    // Текстовые поля - общие характеристики
    ['Категория товара', 'category', 'text'],
    ['Тип', 'type', 'text'],
    ['Назначение', 'purpose', 'text'],
    ['Область применения', 'application_area', 'text'],
    ['Ориентация', 'orientation', 'text'],
    ['Форма', 'shape', 'text'],
    ['Управление', 'control_type', 'text'],
    ['Механизм', 'mechanism', 'text'],
    ['Расположение чаши', 'bowl_position', 'text'],
    ['Встраиваемая система', 'built_in_system', 'bool'],
    ['Комплектация', 'package_contents', 'text'],
    ['Душевой гарнитур в комплекте', 'shower_set_included', 'text'],

    // Текстовые поля - материалы и покрытия
    ['Материал', 'material', 'text'],
    ['Материал упаковки', 'packaging_material', 'text'],
    ['Поверхность', 'surface_finish', 'text'],
    ['Покрытие', 'coating', 'text'],
    ['Цвет покрытия', 'color', 'text'],

    // Текстовые поля - дизайн и исполнение
    ['Исполнение излива', 'spout_design', 'text'],
    ['Стилистика дизайна', 'design_style', 'text'],
    ['Принцип работы', 'operating_principle', 'text'],

    // Текстовые поля - страна и гарантия
    ['Страна товарного знака', 'brand_country', 'text'],
    ['Страна производства', 'country_of_origin', 'text'],
    ['Гарантия, лет', 'warranty', 'text'],
  ];

  function normKey(s) {
    return (s || '')
      .toLowerCase()
      .replace(/\u00A0/g, ' ')
      .replace(/[, ]+см\b/g, ' см')
      .replace(/[, ]+мм\b/g, ' мм')
      .replace(/\bcм\b/g, 'см') // латинская c → см
      .replace(/[.:;]+$/, '')
      .replace(/ё/g, 'е')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const DICT = new Map();
  for (const [ru, field, type] of RAW) {
    DICT.set(normKey(ru), { field, type });
    // частые варианты
    DICT.set(normKey(ru.replace(/см/gi, 'cм')), { field, type });
    if (/Вес/i.test(ru)) DICT.set(normKey('Вес,кг'), { field, type });
  }

  const RESERVED_RU_LABELS = new Set([normKey('Артикул'), normKey('Название')]);
  const BRAND_WORDS = ['Savol', 'Fmark'];
  const HOST = (location.hostname || '').toLowerCase();
  const IS_FMARK = /fmark\.ru$/.test(HOST);
  const STORAGE_KEY = '__PDW_NAV_PARSER_STATE_V1__';
  const UPDATE_STATE_KEY = '__PDW_NAV_UPDATE_STATE_V1__';
  // Система версий:
  // - APP_VERSION: техническая версия скрипта (должна совпадать с @version в заголовке)
  // - Версия в latest.json: версия для отображения пользователю
  // Для перехода на V5, V6 и т.д. просто измените обе версии:
  //   1. @version в заголовке (строка 4)
  //   2. APP_VERSION здесь (строка ниже)
  //   3. version в latest.json
  // Пример: для V5.0 -> @version 5.0, APP_VERSION = '5.0', latest.json: "version": "5.0"
  const APP_VERSION = '4.2';
  const UPDATE_CONFIG = {
    infoUrl: 'https://raw.githubusercontent.com/crococrystal/Products-Parser/main/latest.json', // URL к JSON манифесту с информацией об обновлениях
    downloadUrl: 'https://raw.githubusercontent.com/crococrystal/Products-Parser/main/navigator-parser.js', // Прямая ссылка на скрипт (опционально, можно указать в манифесте)
    autoCheck: false, // set true to ping infoUrl on launch (respects autoCheckIntervalMs)
    autoCheckIntervalMs: 6 * 60 * 60 * 1000,
    reloadAfterInstall: false
  };
  const HAS_GM_STORAGE = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
  const MIN_DELAY_SEC = 5;
  const DEFAULT_DELAY_SEC = 10;
  const DEFAULT_JITTER_SEC = 5;
  const MIN_DELAY_MS = MIN_DELAY_SEC * 1000;
  const SEARCH_BUTTON_SEL = '.top-btn.inline-search-show, .inline-search-show';
  const SEARCH_INPUT_SEL = '#title-search-input, .search-input';
  const SEARCH_NOT_FOUND_SELECTOR = '.alert.alert-danger, .alert-danger, .alert .notetext, .notetext';
  const SEARCH_NOT_FOUND_RE = /ничего не найдено/i;
  const DESCRIPTION_SELECTORS = [
    '#desc .content[itemprop="description"]',
    '#desc .content',
    '.tab-pane.active#desc [itemprop="description"]',
    '.content.detail-text-wrap[itemprop="description"]',
    '[itemprop="description"]'
  ];
  const TSV_DELIM = '\t';
  const RANGE_FIELD_MAP = {
    height_min_mm: 'height_max_mm',
    length_min_mm: 'length_max_mm',
    width_min_mm: 'width_max_mm'
  };

  function createEmptyStore() {
    return { items: {}, order: [] };
  }

  function normalizeStore(data) {
    const base = createEmptyStore();
    if (!data || typeof data !== 'object') return base;
    if (data.items && typeof data.items === 'object') {
      for (const [sku, entry] of Object.entries(data.items)) {
        if (!sku) continue;
        base.items[sku] = normalizeStoreEntry(entry, sku);
      }
    }
    if (Array.isArray(data.order)) {
      for (const sku of data.order) {
        if (typeof sku === 'string' && base.items[sku]) base.order.push(sku);
      }
    }
    if (!base.order.length) base.order = Object.keys(base.items);
    return base;
  }
  const NAV_LINE_HEIGHT = 20;

  function normalizeHostKey(value) {
    const raw = String(value || '').trim().toLowerCase();
    return raw || 'unknown';
  }

  function createEmptyStoreEntry(sku) {
    return { sku, hostData: {}, hostOrder: [], lastUpdatedAt: 0 };
  }

  function ensureHostOrder(entry, hostKey) {
    if (!entry || !hostKey) return;
    if (!Array.isArray(entry.hostOrder)) entry.hostOrder = [];
    if (!entry.hostOrder.includes(hostKey)) entry.hostOrder.push(hostKey);
  }

  function getEntryHostKeys(entry) {
    if (!entry) return [];
    const keys = Array.isArray(entry.hostOrder) && entry.hostOrder.length
      ? entry.hostOrder.slice()
      : Object.keys(entry.hostData || {});
    return keys.filter(key => key && entry.hostData && entry.hostData[key]);
  }

  function hasHostData(entry) {
    return !!(entry && entry.hostData && Object.keys(entry.hostData).length);
  }

  function normalizeStoreEntry(rawEntry, sku) {
    const entry = createEmptyStoreEntry(sku);
    if (!rawEntry || typeof rawEntry !== 'object') return entry;
    const hasHostData = rawEntry.hostData && typeof rawEntry.hostData === 'object';
    if (hasHostData) {
      for (const [key, hostEntry] of Object.entries(rawEntry.hostData)) {
        if (!hostEntry) continue;
        const hostKey = normalizeHostKey(hostEntry.host || key);
        entry.hostData[hostKey] = {
          host: hostKey,
          hostLabel: hostEntry.hostLabel || hostEntry.host || key || hostKey,
          name: hostEntry.name || '',
          updatedAt: typeof hostEntry.updatedAt === 'number' ? hostEntry.updatedAt : (rawEntry.updatedAt || 0),
          columns: cloneColumns(hostEntry.columns)
        };
        ensureHostOrder(entry, hostKey);
      }
    } else {
      const hostKey = normalizeHostKey(rawEntry.host || HOST);
      entry.hostData[hostKey] = {
        host: hostKey,
        hostLabel: rawEntry.host || hostKey,
        name: rawEntry.name || '',
        updatedAt: rawEntry.updatedAt || 0,
        columns: cloneColumns(rawEntry.columns)
      };
      ensureHostOrder(entry, hostKey);
    }
    entry.lastUpdatedAt = Math.max(
      0,
      ...Object.values(entry.hostData || {}).map(hostEntry => hostEntry && hostEntry.updatedAt ? hostEntry.updatedAt : 0)
    );
    if (!entry.hostOrder.length) entry.hostOrder = Object.keys(entry.hostData || {});
    return entry;
  }

  function createNavigatorDefaults() {
    return {
      lines: [],
      running: false,
      stage: 'idle',
      index: 0,
      currentSku: '',
      lastStartAt: 0,
      delaySeconds: DEFAULT_DELAY_SEC,
      jitterSeconds: DEFAULT_JITTER_SEC,
      lastMsg: '',
      awaitingParser: false,
      pendingSku: '',
      delayPlan: [],
      lastProcessedIndex: -1,
      lastProcessedSku: '',
      lastHighlightIndex: -1
    };
  }

  function normalizeNavigator(data) {
    const base = createNavigatorDefaults();
    if (!data || typeof data !== 'object') return base;
    base.lines = Array.isArray(data.lines)
      ? data.lines
          .filter(item => item && typeof item.sku === 'string' && item.sku.trim())
          .map(item => {
            const trimmed = item.sku.trim();
            const flag = item.flag === '✅' || item.flag === '🔄' || item.flag === '❌' ? item.flag : '';
            return { sku: trimmed, flag };
          })
      : [];
    base.running = !!data.running;
    base.stage = data.stage || 'idle';
    base.index = Number.isInteger(data.index) ? data.index : 0;
    base.currentSku = typeof data.currentSku === 'string' ? data.currentSku : '';
    base.lastStartAt = typeof data.lastStartAt === 'number' ? data.lastStartAt : 0;
    const legacyBaseMs = typeof data.baseMs === 'number' && data.baseMs > 0 ? data.baseMs : null;
    const legacyDelaySeconds = legacyBaseMs ? Math.max(MIN_DELAY_SEC, Math.round((legacyBaseMs / 1000) * 10) / 10) : null;
    base.delaySeconds =
      typeof data.delaySeconds === 'number'
        ? Math.max(MIN_DELAY_SEC, data.delaySeconds)
        : (legacyDelaySeconds || DEFAULT_DELAY_SEC);
    base.jitterSeconds =
      typeof data.jitterSeconds === 'number' && data.jitterSeconds >= 0
        ? data.jitterSeconds
        : DEFAULT_JITTER_SEC;
    base.lastMsg = typeof data.lastMsg === 'string' ? data.lastMsg : '';
    base.awaitingParser = !!data.awaitingParser;
    base.pendingSku = typeof data.pendingSku === 'string' ? data.pendingSku : '';
    base.delayPlan = Array.isArray(data.delayPlan)
      ? data.delayPlan
          .map(entry => ({
            sku: entry && typeof entry.sku === 'string' ? entry.sku : '',
            ms: entry && typeof entry.ms === 'number' && entry.ms > 0 ? entry.ms : 0
          }))
          .filter(entry => entry.sku && entry.ms)
      : [];
    base.lastProcessedIndex = Number.isInteger(data.lastProcessedIndex) ? data.lastProcessedIndex : -1;
    base.lastProcessedSku = typeof data.lastProcessedSku === 'string' ? data.lastProcessedSku : '';
    base.lastHighlightIndex = Number.isInteger(data.lastHighlightIndex) ? data.lastHighlightIndex : -1;
    return base;
  }

  function createSharedState() {
    return { products: createEmptyStore(), navigator: createNavigatorDefaults() };
  }

  function loadSharedState() {
    try {
      const raw = HAS_GM_STORAGE
        ? GM_getValue(STORAGE_KEY, null)
        : (typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null);
      if (!raw) return createSharedState();
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return {
        products: normalizeStore(parsed && parsed.products),
        navigator: normalizeNavigator(parsed && parsed.navigator)
      };
    } catch (err) {
      console.warn('[PDW] cannot load state', err);
      return createSharedState();
    }
  }

  function persistSharedState(payload) {
    try {
      const text = JSON.stringify(payload);
      if (HAS_GM_STORAGE) {
        GM_setValue(STORAGE_KEY, text);
      } else if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, text);
      }
    } catch (err) {
      console.warn('[PDW] cannot persist state', err);
    }
  }

  let sharedState = loadSharedState();
  let storeData = sharedState.products;
  let navigatorState = sharedState.navigator;
  let updateState = loadUpdateState();
  navigatorState.lines = sanitizeNavigatorLines(navigatorState.lines);
  refreshLastProcessedMarker();
  sharedState.navigator = navigatorState;
  persistSharedState(sharedState);

  function persistStore(store) {
    sharedState.products = store;
    persistSharedState(sharedState);
  }

  function persistNavigator() {
    sharedState.navigator = navigatorState;
    persistSharedState(sharedState);
  }

  function parseVersionParts(value) {
    return String(value || '')
      .split(/[^0-9]+/)
      .filter(Boolean)
      .map(part => parseInt(part, 10) || 0);
  }

  function compareVersions(current, next) {
    const curParts = parseVersionParts(current);
    const nextParts = parseVersionParts(next);
    if (!nextParts.length) return 0;
    const total = Math.max(curParts.length, nextParts.length);
    for (let i = 0; i < total; i += 1) {
      const cur = curParts[i] || 0;
      const nxt = nextParts[i] || 0;
      if (cur > nxt) return 1;
      if (cur < nxt) return -1;
    }
    return 0;
  }

  function createUpdateState() {
    return {
      lastCheckedAt: 0,
      latestVersion: APP_VERSION,
      downloadUrl: '',
      available: false,
      notes: ''
    };
  }

  function normalizeUpdateState(data) {
    const base = createUpdateState();
    if (!data || typeof data !== 'object') return base;
    base.lastCheckedAt = typeof data.lastCheckedAt === 'number' ? data.lastCheckedAt : 0;
    const verStr = typeof data.latestVersion === 'string' && data.latestVersion ? String(data.latestVersion).trim().replace(/[^0-9.]/g, '') : '';
    base.latestVersion = verStr || APP_VERSION;
    base.downloadUrl = typeof data.downloadUrl === 'string' ? String(data.downloadUrl).trim() : '';
    base.notes = typeof data.notes === 'string' ? String(data.notes).trim() : '';
    base.available = compareVersions(APP_VERSION, base.latestVersion) < 0;
    return base;
  }

  function loadUpdateState() {
    try {
      const raw = HAS_GM_STORAGE
        ? GM_getValue(UPDATE_STATE_KEY, null)
        : (typeof localStorage !== 'undefined' ? localStorage.getItem(UPDATE_STATE_KEY) : null);
      if (!raw) return createUpdateState();
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return normalizeUpdateState(parsed);
    } catch (err) {
      console.warn('[PDW] cannot load update state', err);
      return createUpdateState();
    }
  }

  function persistUpdateState() {
    try {
      const payload = JSON.stringify({
        lastCheckedAt: updateState.lastCheckedAt || 0,
        latestVersion: updateState.latestVersion || APP_VERSION,
        downloadUrl: updateState.downloadUrl || '',
        available: !!updateState.available,
        notes: updateState.notes || ''
      });
      if (HAS_GM_STORAGE) {
        GM_setValue(UPDATE_STATE_KEY, payload);
      } else if (typeof localStorage !== 'undefined') {
        localStorage.setItem(UPDATE_STATE_KEY, payload);
      }
    } catch (err) {
      console.warn('[PDW] cannot persist update state', err);
    }
  }

  // ---------- Навигационные утилиты ----------
  function now() {
    return Date.now();
  }

  function waitFor(selOrFn, timeout = 5000, step = 120) {
    return new Promise(resolve => {
      const start = now();
      const timer = setInterval(() => {
        let val = null;
        try {
          val = typeof selOrFn === 'string' ? document.querySelector(selOrFn) : selOrFn();
        } catch (_) {}
        if (val) {
          clearInterval(timer);
          resolve(val);
          return;
        }
        if (now() - start > timeout) {
          clearInterval(timer);
          resolve(null);
        }
      }, step);
    });
  }

  function textMatch(el, needle) {
    if (!el || !needle) return false;
    return el.textContent.replace(/\s+/g, ' ').toUpperCase().includes(String(needle).toUpperCase());
  }

  function findResultLinkBySku(sku) {
    const anchors = Array.from(document.querySelectorAll('.title a[href], a[href]'));
    return anchors.find(a => textMatch(a, sku)) || null;
  }

  function isSavolSearchPage() {
    if (IS_FMARK) return false;
    const path = (location && location.pathname) ? location.pathname.toLowerCase() : '';
    return path.includes('/search');
  }

  function detectSearchNotFoundAlert() {
    if (!isSavolSearchPage()) return false;
    const alert = document.querySelector(SEARCH_NOT_FOUND_SELECTOR);
    if (!alert) return false;
    const text = (alert.textContent || '').trim();
    if (!text) return false;
    return SEARCH_NOT_FOUND_RE.test(text.toLowerCase());
  }

  function isProductContextInvalid() {
    return detectSearchNotFoundAlert();
  }

  const SPINNER_DEFAULTS = {
    lines: 12,
    length: 7,
    width: 5,
    radius: 10,
    scale: 1,
    corners: 1,
    color: '#6ef2b6',
    fadeColor: 'transparent',
    animation: 'spinner-line-fade-default',
    rotate: 0,
    direction: 1,
    speed: 1.2,
    zIndex: 2e9,
    className: 'spinner',
    top: '50%',
    left: '50%',
    shadow: '0 0 1px transparent',
    position: 'absolute'
  };

  function Spinner(opts) {
    this.opts = Object.assign({}, SPINNER_DEFAULTS, opts || {});
    this.el = null;
  }

  Spinner.prototype.spin = function spin(target) {
    this.stop();
    this.el = document.createElement('div');
    this.el.className = this.opts.className;
    this.el.setAttribute('role', 'progressbar');
    this.el.style.position = this.opts.position;
    this.el.style.width = '0';
    this.el.style.zIndex = String(this.opts.zIndex);
    this.el.style.left = this.opts.left;
    this.el.style.top = this.opts.top;
    this.el.style.transform = `scale(${this.opts.scale})`;
    if (target) target.insertBefore(this.el, target.firstChild || null);
    drawSpinnerLines(this.el, this.opts);
    return this;
  };

  Spinner.prototype.stop = function stop() {
    if (this.el && this.el.parentNode) this.el.parentNode.removeChild(this.el);
    this.el = null;
    return this;ну
  };

  function spinnerColor(color, idx) {
    return typeof color === 'string' ? color : color[idx % color.length];
  }

  function drawSpinnerLines(el, opts) {
    const borderRadius = `${Math.round(opts.corners * opts.width * 500) / 1000}px`;
    let shadow = 'none';
    if (opts.shadow === true) shadow = '0 2px 4px #000';
    else if (typeof opts.shadow === 'string') shadow = opts.shadow;
    const shadows = parseSpinnerBoxShadow(shadow);
    for (let i = 0; i < opts.lines; i += 1) {
      const degrees = Math.trunc((360 / opts.lines) * i + opts.rotate);
      const backgroundLine = document.createElement('div');
      backgroundLine.style.position = 'absolute';
      backgroundLine.style.top = `${-opts.width / 2}px`;
      backgroundLine.style.width = `${opts.length + opts.width}px`;
      backgroundLine.style.height = `${opts.width}px`;
      backgroundLine.style.background = spinnerColor(opts.fadeColor, i);
      backgroundLine.style.borderRadius = borderRadius;
      backgroundLine.style.transformOrigin = 'left';
      backgroundLine.style.transform = `rotate(${degrees}deg) translateX(${opts.radius}px)`;
      let delay = (i * opts.direction) / opts.lines / opts.speed;
      delay -= 1 / opts.speed;
      const line = document.createElement('div');
      line.style.width = '100%';
      line.style.height = '100%';
      line.style.background = spinnerColor(opts.color, i);
      line.style.borderRadius = borderRadius;
      line.style.boxShadow = normalizeSpinnerShadow(shadows, degrees);
      line.style.animation = `${1 / opts.speed}s linear ${delay}s infinite ${opts.animation}`;
      backgroundLine.appendChild(line);
      el.appendChild(backgroundLine);
    }
  }

  function parseSpinnerBoxShadow(boxShadow) {
    const regex = /^\s*([a-zA-Z]+\s+)?(-?\d+(\.\d+)?)([a-zA-Z]*)\s+(-?\d+(\.\d+)?)([a-zA-Z]*)(.*)$/;
    const shadows = [];
    boxShadow.split(',').forEach(shadow => {
      const matches = shadow.match(regex);
      if (!matches) return;
      const x = Number(matches[2]);
      const y = Number(matches[5]);
      let xUnits = matches[4];
      let yUnits = matches[7];
      if (x === 0 && !xUnits) xUnits = yUnits;
      if (y === 0 && !yUnits) yUnits = xUnits;
      if (xUnits !== yUnits) return;
      shadows.push({
        prefix: matches[1] || '',
        x,
        y,
        xUnits,
        yUnits,
        end: matches[8]
      });
    });
    return shadows;
  }

  function normalizeSpinnerShadow(shadows, degrees) {
    const normalized = [];
    for (const shadow of shadows) {
      const [nx, ny] = rotateOffset(shadow.x, shadow.y, degrees);
      normalized.push(`${shadow.prefix}${nx}${shadow.xUnits} ${ny}${shadow.yUnits}${shadow.end}`);
    }
    return normalized.join(', ');
  }

  function rotateOffset(x, y, degrees) {
    const radians = (degrees * Math.PI) / 180;
    const sin = Math.sin(radians);
    const cos = Math.cos(radians);
    return [
      Math.round((x * cos + y * sin) * 1000) / 1000,
      Math.round((-x * sin + y * cos) * 1000) / 1000
    ];
  }

  // ---------- Общие утилиты ----------
  function cloneColumns(columns) {
    return (Array.isArray(columns) ? columns : []).map(c => ({
      field: c && c.field ? c.field : '',
      type: c && c.type ? c.type : '',
      ruLabel: c && c.ruLabel ? c.ruLabel : '',
      value: c && c.value != null ? c.value : ''
    }));
  }

  function getStoreEntry(sku) {
    if (!sku) return null;
    return storeData.items[sku] || null;
  }

  function ensureSkuOrderFirst(sku) {
    storeData.order = [sku, ...storeData.order.filter(x => x !== sku)];
  }

  function removeSkuFromOrder(sku) {
    storeData.order = storeData.order.filter(x => x !== sku);
  }

  function columnsEqual(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      const ca = a[i] || {};
      const cb = b[i] || {};
      if ((ca.field || '') !== (cb.field || '')) return false;
      if ((ca.type || '') !== (cb.type || '')) return false;
      if ((ca.ruLabel || '') !== (cb.ruLabel || '')) return false;
      if ((ca.value || '') !== (cb.value || '')) return false;
    }
    return true;
  }

  function upsertStoreEntry({ sku, name, host, columns }) {
    if (!sku) return;
    const hostKey = normalizeHostKey(host || HOST);
    if (!storeData.items[sku]) storeData.items[sku] = createEmptyStoreEntry(sku);
    const entry = storeData.items[sku];
    const payload = {
      host: hostKey,
      hostLabel: host || HOST || hostKey,
      name: name || '',
      updatedAt: Date.now(),
      columns: cloneColumns(columns)
    };
    entry.hostData[hostKey] = payload;
    ensureHostOrder(entry, hostKey);
    entry.lastUpdatedAt = Math.max(entry.lastUpdatedAt || 0, payload.updatedAt);
    storeData.items[sku] = entry;
    ensureSkuOrderFirst(sku);
    persistStore(storeData);
  }

  function deleteStoreEntry(sku) {
    if (!sku || !storeData.items[sku]) return;
    delete storeData.items[sku];
    removeSkuFromOrder(sku);
    persistStore(storeData);
  }

  // ---------- UI ----------
  const Z = 2147483000;

  const btn = document.createElement('button');
  Object.assign(btn.style, {
    position: 'fixed',
    right: '16px',
    bottom: '16px',
    padding: '10px 12px',
    font: '13px/1.2 system-ui,-apple-system,Segoe UI,Roboto,Arial',
    background: '#111',
    color: '#fff',
    border: '1px solid rgba(255,255,255,.15)',
    borderRadius: '10px',
    boxShadow: '0 6px 20px rgba(0,0,0,.25)',
    cursor: 'pointer',
    zIndex: String(Z)
  });
  const btnDot = document.createElement('span');
  btnDot.className = 'btn-dot dot-sync';
  const btnLabel = document.createElement('span');
  btnLabel.className = 'btn-text';
  btnLabel.textContent = 'Синхронизация...';
  btn.append(btnDot, btnLabel);
  (document.body || document.documentElement).appendChild(btn);

  const navBtn = document.createElement('button');
  Object.assign(navBtn.style, {
    position: 'fixed',
    right: '190px',
    bottom: '16px',
    padding: '10px 14px',
    font: '13px/1.2 system-ui,-apple-system,Segoe UI,Roboto,Arial',
    background: '#111',
    color: '#fff',
    border: '1px solid rgba(255,255,255,.15)',
    borderRadius: '10px',
    boxShadow: '0 6px 20px rgba(0,0,0,.25)',
    cursor: 'pointer',
    zIndex: String(Z)
  });
  navBtn.textContent = 'Навигатор — пауза';
  (document.body || document.documentElement).appendChild(navBtn);

  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.right = '16px';
  host.style.bottom = '64px';
  host.style.zIndex = String(Z + 1);
  const shadow = host.attachShadow({ mode: 'open' });

const style = document.createElement('style');
style.textContent = `
* { box-sizing: border-box; }
.panel { width: 640px; max-width: min(95vw, 940px); max-height: min(90vh, 860px);
  background: #0b0b0c; color: #e6e6e6; border: 1px solid #2a2a2a; border-radius: 12px;
  box-shadow: 0 12px 40px rgba(0,0,0,.5); display: none; flex-direction: column;
  resize: both; overflow: hidden; }
.header { display: flex; align-items: center; gap: 8px; padding: 10px 12px;
  background: #121214; border-bottom: 1px solid #232325; }
.header b { font: 600 13px/1 system-ui,-apple-system,Segoe UI,Roboto,Arial; }
.spacer { flex: 1; }
.btn { font: 12px/1.1 system-ui,-apple-system,Segoe UI,Roboto,Arial;
  color: #eaeaea; background: #1a1a1d; border: 1px solid #323237; border-radius: 8px; padding: 6px 8px; cursor: pointer; }
.btn:hover { background: #222227; }
.btn.btn-accent { background: #2f2ff1; border-color: rgba(120,140,255,.8); color: #fff; }
.btn.btn-accent:hover { background: #4040ff; }
.btn:disabled { opacity: 0.55; cursor: not-allowed; }
.btn-text { font-weight: 600; }
.btn-dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; margin-right: 6px;
  box-shadow: 0 0 6px rgba(255,255,255,.4); transition: background .2s ease, box-shadow .2s ease; }
.dot-sync { background: #ffc857; animation: pulse 1.6s infinite; }
.dot-ready { background: #36f8a4; box-shadow: 0 0 8px rgba(54,248,164,.7); }
.dot-error { background: #ff6b6b; box-shadow: 0 0 8px rgba(255,107,107,.7); }
@keyframes pulse {
  0%, 100% { box-shadow: 0 0 4px rgba(255,200,87,.4); }
  50% { box-shadow: 0 0 10px rgba(255,200,87,.9); }
}
.body { display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; }
.tabs { display: flex; align-items: flex-end; gap: 8px; padding: 0 10px; border-bottom: 1px solid #1b1c21; flex-wrap: wrap; }
.tab { padding: 6px 12px; border-radius: 8px 8px 0 0; border: 1px solid transparent; background: transparent; color: #9da3ba;
  font: 600 11px/1 system-ui,-apple-system,Segoe UI,Roboto,Arial; text-transform: uppercase; letter-spacing: 0.06em; cursor: pointer; }
.tab.active { background: #1a1b1f; color: #f4f6ff; border-color: #2b2c33 #2b2c33 transparent #2b2c33; }
.content { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
.tab-content { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 12px 10px; display: flex; flex-direction: column; gap: 16px; }
.tab-content.hidden { display: none; }
.section { display: flex; flex-direction: column; gap: 8px; }
.section-title { display: flex; align-items: center; gap: 8px; font: 600 12px/1 system-ui,-apple-system,Segoe UI,Roboto,Arial; text-transform: uppercase; letter-spacing: 0.05em; color: #9aa4c7; }
.section-tag { font: 11px/1.2 system-ui,-apple-system,Segoe UI,Roboto,Arial; color: #c2c8ff; margin-left: auto; }
.pairs { display: flex; flex-direction: column; gap: 8px; }
.pair { border: 1px solid #1b1c21; background: #121316; border-radius: 8px; padding: 8px 10px; }
.pair-line { font: 13px/1.5 system-ui,-apple-system,Segoe UI,Roboto,Arial; color: #f2f2f3; }
.pair-label { font-weight: 600; color: #b8c6ff; margin-right: 4px; }
.pair-label-missing { color: #ffd700; }
.pair-value { color: #f8f8f8; }
.pair-value.multiline { display: block; margin-top: 4px; white-space: pre-wrap; font: 12px/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace; }
.pair-meta { font: 11px/1.4 system-ui,-apple-system,Segoe UI,Roboto,Arial; color: #9aa0a6; margin-top: 4px; }
.pairs-empty { color: #8a8f99; font-size: 12px; padding: 6px 0; }
.storage-list { display: flex; flex-direction: column; gap: 8px; }
.storage-item { border: 1px solid #1b1c21; background: #0f1014; border-radius: 8px; padding: 8px 10px; }
.storage-header { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .storage-info { display: flex; flex-direction: column; gap: 2px; }
    .storage-sku { font: 600 13px/1.2 system-ui,-apple-system,Segoe UI,Roboto,Arial; color: #f7f7f8; }
    .storage-name { font: 12px/1.3 system-ui,-apple-system,Segoe UI,Roboto,Arial; color: #c9d2ff; }
    .storage-meta { font: 11px/1.3 system-ui,-apple-system,Segoe UI,Roboto,Arial; color: #8b92a3; margin-top: 4px; }
    .storage-actions { display: flex; align-items: center; gap: 6px; }
.storage-host-list { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
.storage-host { border: 1px solid #1b1c21; border-radius: 8px; padding: 6px 8px; background: #111216; }
.storage-host-header { display: flex; align-items: center; gap: 8px; }
.storage-host-name { font: 600 12px/1.2 system-ui,-apple-system,Segoe UI,Roboto,Arial; color: #d7ddff; }
.storage-host-meta { font: 11px/1.2 system-ui,-apple-system,Segoe UI,Roboto,Arial; color: #9aa0a6; }
.storage-host-actions { margin-left: auto; display: flex; gap: 6px; }
.storage-compare { margin-top: 8px; border: 1px solid #202134; border-radius: 8px; padding: 8px; background: #0d0d13; }
.storage-compare.hidden { display: none; }
.storage-compare-table { width: 100%; border-collapse: collapse; font: 12px/1.2 ui-monospace,Menlo,Consolas,monospace; color: #f5f5f5; }
.storage-compare-table th,
.storage-compare-table td { border: 1px solid #2a2b3a; padding: 4px 6px; text-align: left; }
.storage-compare-table th { background: #171827; color: #d0d4ff; }
.update-spinner { width: 34px; height: 34px; position: relative; display: none; }
.update-spinner.active { display: inline-flex; align-items: center; justify-content: center; }
.update-spinner.hidden { display: none !important; }
.spinner { position: relative; }
@keyframes spinner-line-fade-default {
  0%, 100% { opacity: 0.22; }
  50% { opacity: 1; }
}
.storage-empty { color: #8a8f99; font-size: 12px; padding: 6px 0; }
.storage-sentinel { text-align: center; padding: 10px; font: 12px/1.3 system-ui,-apple-system,Segoe UI,Roboto,Arial; color: #9aa0a6; }
.btn-sm { font-size: 11px; padding: 4px 6px; }
.btn-icon { padding: 4px; width: 26px; min-width: 26px; text-align: center; }
.btn-icon.danger { color: #ff9b9b; border-color: rgba(255,155,155,.4); }
.btn-icon.danger:hover { background: rgba(255,75,109,.12); }
#csvbox { width: 1px; height: 1px; border: 0; padding: 0; margin: 0; opacity: 0; pointer-events: none; position: absolute; }
.footer { display: flex; align-items: center; gap: 10px; padding: 10px; border-top: 1px solid #232325; background: #0e0e10; flex-wrap: wrap; }
.hint { color: #9aa0a6; font-size: 12px; }
.hint.ok { color: #36f8a4; }
.hint.highlight { color: #6ef2b6; font-size: 13px; font-weight: 600; }
.hint.warn { color: #ffc857; }
#navCount { font-size: 14px; font-weight: 600; color: #f8f9ff; }
#navEta { font-size: 13px; font-weight: 600; color: #cbd2ff; }
.version-label { font-size: 12px; font-weight: 600; color: #a5adff; margin-left: auto; }
.status-pill { font: 11px/1.1 system-ui,-apple-system,Segoe UI,Roboto,Arial; border-radius: 999px; padding: 4px 10px; background: rgba(54,248,164,.15); border: 1px solid rgba(54,248,164,.5); color: #36f8a4; }
.status-pill.warn { background: rgba(255,200,87,.12); border-color: rgba(255,200,87,.6); color: #ffc857; }
.status-pill.error { background: rgba(255,107,107,.15); border-color: rgba(255,107,107,.6); color: #ff6b6b; }
.nav-controls { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.nav-controls input { width: 80px; background: #0b0b0c; border: 1px solid #323237; border-radius: 6px; padding: 4px 6px; color: #f2f2f3; font: 12px/1.2 system-ui,-apple-system,Segoe UI,Roboto,Arial; text-align: center; }
.nav-textarea { width: 100%; min-height: 220px; background: #060607; color: #f0f0f0; border: 1px solid #23232b; border-radius: 10px; padding: 10px; font: 12px/1.4 ui-monospace,Menlo,Consolas,monospace; resize: vertical; white-space: pre; }
.nav-textarea::selection { background: rgba(255, 230, 120, 0.9); color: #1b1c21; }
.nav-textarea-wrapper { position: relative; }
.nav-textarea-shell { position: relative; flex: 1 1 auto; }
.nav-textarea-wrapper.split { display: flex; gap: 12px; align-items: stretch; }
.nav-textarea-wrapper.split .nav-textarea-shell { flex: 1 1 55%; }
.nav-textarea-wrapper.split .nav-textarea { min-height: 260px; }
.nav-line-highlight { position: absolute; left: 0; right: 0; background: rgba(255, 232, 90, 0.45); border: 1px solid rgba(255, 214, 10, 0.6); pointer-events: none; border-radius: 4px; z-index: 1; top: 0; }
.sku-tools-pane { width: 45%; min-width: 240px; background: #0d0d10; border: 1px solid #2e2f35; border-radius: 10px; padding: 10px; display: flex; flex-direction: column; gap: 8px; }
.sku-tools-pane.hidden { display: none; }
.sku-tools-title { font: 600 12px/1 system-ui,-apple-system,Segoe UI,Roboto,Arial; letter-spacing: 0.05em; color: #f4f6ff; text-transform: uppercase; }
.sku-tools-textarea { flex: 1 1 auto; min-height: 180px; background: #050506; color: #f0f0f0; border: 1px solid #2d2d32; border-radius: 8px; padding: 8px; font: 12px/1.4 ui-monospace,Menlo,Consolas,monospace; resize: vertical; }
.sku-tools-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.config-actions-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.config-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.config-body { margin-top: 8px; display: flex; flex-direction: column; gap: 8px; }
.config-body-title { font-size: 12px; color: #c2c8ff; text-transform: uppercase; letter-spacing: 0.05em; }
.nav-footer { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.next-hint { font: 600 11px/1.2 system-ui,-apple-system,Segoe UI,Roboto,Arial; color: #ffc857; }
.next-hint.active { background: rgba(255,200,87,.18); border: 1px solid rgba(255,200,87,.5); color: #fff9d9; border-radius: 999px; padding: 2px 8px; }
.backup-body { display: flex; flex-direction: column; gap: 8px; }
.backup-footer { justify-content: flex-start; }
.hidden { display: none !important; }
`;
  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.innerHTML = `
    <div class="header">
      <b>Data Parser Navigation</b>
      <span class="spacer"></span>
      <button class="btn" id="close">Закрыть</button>
    </div>
    <div class="body">
      <div class="tabs">
        <button class="tab active" data-tab="nav">Навигация</button>
        <button class="tab" data-tab="current">Текущий товар</button>
        <button class="tab" data-tab="saved">Сохраненные товары</button>
      </div>
      <div class="content">
        <div class="tab-content" id="tab-nav">
            <div class="section">
              <div class="section-title">
                <span>Список SKU</span>
                <span class="status-pill" id="navStatusPill">пауза</span>
              </div>
              <div class="nav-controls">
                <button class="btn" id="navToggle">Запустить</button>
                <button class="btn btn-sm" id="navReset">Сбросить прогресс</button>
                <label class="hint">⏱
                  <input id="navDelay" type="number" min="${MIN_DELAY_SEC}" step="0.5" value="${navigatorState.delaySeconds ?? DEFAULT_DELAY_SEC}">
                </label>
                <label class="hint">±
                  <input id="navJitter" type="number" min="0" step="0.5" value="${navigatorState.jitterSeconds ?? DEFAULT_JITTER_SEC}">
                </label>
                <span class="hint" id="navTempo"></span>
              </div>
              <div class="nav-textarea-wrapper" id="navTextareaWrapper">
                <div class="nav-textarea-shell">
                  <textarea id="navTextarea" class="nav-textarea" spellcheck="false" placeholder="Вставьте список SKU. Поддерживаются эмодзи: ✅, ❌, 🔄"></textarea>
                  <div id="navLineHighlight" class="nav-line-highlight" style="display: none;"></div>
                </div>
                <div id="skuToolsPane" class="sku-tools-pane hidden">
                  <div class="sku-tools-title" id="skuToolsTitle">Работа со списком</div>
                  <textarea id="skuToolsTextarea" class="sku-tools-textarea" spellcheck="false" placeholder="Вставьте артикулы, каждый с новой строки"></textarea>
                  <div class="sku-tools-actions">
                    <button class="btn btn-sm" id="skuToolsApply">Применить</button>
                    <button class="btn btn-sm" id="skuToolsCancel">Отменить</button>
                  </div>
                </div>
              </div>
              <div class="nav-footer">
                <span class="hint" id="navStatus"></span>
                <span class="hint" id="navCount"></span>
                <span class="hint next-hint" id="navNext"></span>
              <span class="spacer"></span>
              <span class="hint" id="navEta"></span>
            </div>
          </div>
          <div class="section">
            <div class="config-actions-row">
              <div class="config-actions">
                <button class="btn btn-sm" id="configToggle">Конфигурация</button>
                <button class="btn btn-sm" id="configCopy">Копировать конфигурацию</button>
                <button class="btn btn-sm" id="configUploadBtn">Загрузить файл конфигурации</button>
                <button class="btn btn-sm" id="addSkuBtn" title="Добавить артикулы в текущий ввод">Добавить артикулы</button>
                <button class="btn btn-sm" id="configDownload">Скачать конфигурацию</button>
                <button class="btn btn-sm" id="sortSkuBtn" title="Сортировать текущие артикулы">Сортировать артикулы</button>
            </div>
            </div>
            <div class="config-body hidden" id="configBody">
              <div class="config-body-title" id="configTitle">Конфигурация с данными товаров</div>
              <textarea id="backupTextarea" class="nav-textarea" spellcheck="false" placeholder="{ \"products\": { ... }, \"navigator\": { ... } }"></textarea>
              <div class="nav-footer backup-footer">
                <button class="btn btn-sm danger" id="backupApply">Применить конфигурацию</button>
                <span class="hint warn" id="backupStatus"></span>
              </div>
            </div>
            <input type="file" id="configFileInput" accept="application/json" class="hidden">
          </div>
        </div>
        <div class="tab-content hidden" id="tab-current">
          <div class="section">
            <div class="section-title">
              <span>Текущий товар</span>
              <span id="currentSkuTag" class="section-tag"></span>
            </div>
            <div id="pairs" class="pairs"></div>
          </div>
          <textarea id="csvbox" spellcheck="false"></textarea>
        </div>
        <div class="tab-content hidden" id="tab-saved">
          <div class="section">
            <div class="section-title">
              <span>Сохраненные товары</span>
              <span class="spacer"></span>
              <div class="storage-actions">
                <button class="btn btn-sm" id="copyAllCsv">Копировать всё CSV</button>
                <button class="btn btn-sm danger" id="clearAll">Удалить всё</button>
              </div>
            </div>
            <div id="storageList" class="storage-list"></div>
          </div>
        </div>
      </div>
      <div class="footer">
        <button class="btn" id="copyCsv">Копировать CSV</button>
        <span class="hint" id="status"></span>
        <span class="hint version-label" id="versionLabel"></span>
        <button class="btn btn-sm" id="updateRequestBtn">Запросить обновление</button>
        <div class="update-spinner hidden" id="updateSpinner"></div>
      </div>
    </div>
  `;

  shadow.appendChild(style);
  shadow.appendChild(panel);
  (document.body || document.documentElement).appendChild(host);

  // ---------- DOM refs ----------
  const listBox = shadow.getElementById('pairs');
  const storageListEl = shadow.getElementById('storageList');
  const csvBox = shadow.getElementById('csvbox');
  const status = shadow.getElementById('status');
  const copyAllBtn = shadow.getElementById('copyAllCsv');
  const clearAllBtn = shadow.getElementById('clearAll');
  const currentSkuTag = shadow.getElementById('currentSkuTag');
  const navTextarea = shadow.getElementById('navTextarea');
  const navLineHighlight = shadow.getElementById('navLineHighlight');
  const navToggleBtn = shadow.getElementById('navToggle');
  const navResetBtn = shadow.getElementById('navReset');
  const navDelayInput = shadow.getElementById('navDelay');
  const navJitterInput = shadow.getElementById('navJitter');
  const navStatusEl = shadow.getElementById('navStatus');
  const navCountEl = shadow.getElementById('navCount');
  const navNextHint = shadow.getElementById('navNext');
  const navEtaEl = shadow.getElementById('navEta');
  const navTempoEl = shadow.getElementById('navTempo');
  const navStatusPill = shadow.getElementById('navStatusPill');
  const configTitleLabel = shadow.getElementById('configTitle');
  const configToggleBtn = shadow.getElementById('configToggle');
  const configCopyBtn = shadow.getElementById('configCopy');
  const configDownloadBtn = shadow.getElementById('configDownload');
  const configUploadBtn = shadow.getElementById('configUploadBtn');
  const addSkuBtn = shadow.getElementById('addSkuBtn');
  const sortSkuBtn = shadow.getElementById('sortSkuBtn');
  const backupApplyBtn = shadow.getElementById('backupApply');
  const backupTextarea = shadow.getElementById('backupTextarea');
  const configBody = shadow.getElementById('configBody');
  const backupStatus = shadow.getElementById('backupStatus');
  const configFileInput = shadow.getElementById('configFileInput');
  const navTextareaWrapper = shadow.getElementById('navTextareaWrapper');
  const skuToolsPane = shadow.getElementById('skuToolsPane');
  const skuToolsTitle = shadow.getElementById('skuToolsTitle');
  const skuToolsTextarea = shadow.getElementById('skuToolsTextarea');
  const skuToolsApplyBtn = shadow.getElementById('skuToolsApply');
  const skuToolsCancelBtn = shadow.getElementById('skuToolsCancel');
  const versionLabel = shadow.getElementById('versionLabel');
  const updateRequestBtn = shadow.getElementById('updateRequestBtn');
  const updateSpinnerHost = shadow.getElementById('updateSpinner');
  let updateSpinnerInstance = null;
  let footerStatusTimer = null;
  const tabButtons = Array.from(shadow.querySelectorAll('.tab'));
  const tabSections = {
    nav: shadow.getElementById('tab-nav'),
    current: shadow.getElementById('tab-current'),
    saved: shadow.getElementById('tab-saved')
  };
  let lastColumns = [];
  let currentSku = '';
  let currentName = '';
  let isSyncing = false;
  let activeTab = 'nav';
  let configVisible = false;
  let skuToolsMode = '';

  if (navTextarea && Array.isArray(navigatorState.lines)) {
    navTextarea.value = navigatorState.lines
      .map(({ sku, flag }) => `${flag ? flag + ' ' : ''}${sku}`)
      .join('\n');
  }

  // ---------- Логика UI ----------
  function setActiveTab(name) {
    if (!tabSections[name]) return;
    activeTab = name;
    tabButtons.forEach(tab => {
      const target = tab.getAttribute('data-tab');
      tab.classList.toggle('active', target === name);
    });
    Object.entries(tabSections).forEach(([key, el]) => {
      el.classList.toggle('hidden', key !== name);
    });
  }
  setActiveTab('nav');

  tabButtons.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.getAttribute('data-tab') || 'current';
      if (target === activeTab) return;
      setActiveTab(target);
    });
  });

  function openPanel(tabName = activeTab) {
    panel.style.display = 'flex';
    setActiveTab(tabName);
    if (isSyncing) {
      setFooterStatus('синхронизация...');
      if (lastColumns.length) renderPairsList(lastColumns);
    } else {
      syncProductData({ render: true });
    }
    const focusIdx = navigatorState.lastProcessedIndex >= 0 ? navigatorState.lastProcessedIndex : navigatorState.index;
    if (focusIdx >= 0) focusNavLine(focusIdx);
  }

  function closePanel() {
    panel.style.display = 'none';
    closeSkuTools();
  }

  function togglePanel(tabName) {
    const visible = panel.style.display === 'flex';
    if (visible) {
      closePanel();
      return;
    }
    openPanel(tabName || activeTab);
  }

  btn.addEventListener('click', () => togglePanel());
  shadow.getElementById('close').addEventListener('click', closePanel);

  shadow.getElementById('copyCsv').addEventListener('click', async () => {
    const text = csvBox.value || '';
    if (!text) {
      setFooterStatus('нет данных');
      return;
    }
    const ok = await copyTextAdvanced(text);
    if (ok) {
      setFooterStatus('скопировано', 'ok');
    } else {
      setFooterStatus('не удалось скопировать', 'warn');
      csvBox.focus();
      csvBox.select();
    }
  });

  if (copyAllBtn) {
    copyAllBtn.addEventListener('click', async () => {
      const text = buildStoreCsv(navigatorState.lines);
      if (!text) {
        setFooterStatus('база пуста', 'warn');
        return;
      }
      const ok = await copyTextAdvanced(text);
      setFooterStatus(ok ? 'скопирована база товаров' : 'не удалось скопировать базу', ok ? 'ok' : 'warn');
    });
  }

  if (clearAllBtn) {
    clearAllBtn.addEventListener('click', () => {
      if (!storeData.order.length) {
        setFooterStatus('база уже пуста', 'warn');
        return;
      }
      storeData = createEmptyStore();
      persistStore(storeData);
      renderStorageList();
      updateLauncherStatus('ready');
      setFooterStatus('все товары удалены', 'ok');
    });
  }

  // ---------- Навигация ----------
  let navTextareaLock = false;
  let navInputTimer = null;
  let parserWaitTimer = null;
  let navigatorRunTimer = null;
  let nextRunReadyAt = 0;

  function sanitizeNavigatorLines(lines) {
    return (lines || []).map(line => {
      if (!line || !line.sku) return line;
      if (line.flag === '✅' && !getStoreEntry(line.sku)) {
        return { sku: line.sku, flag: '' };
      }
      return line;
    });
  }

  function isLineCompleted(line) {
    return !!(line && (line.flag === '✅' || line.flag === '❌'));
  }

  function isLinePending(line) {
    return !!(line && !isLineCompleted(line));
  }

  function refreshLastProcessedMarker() {
    if (!navigatorState || !Array.isArray(navigatorState.lines) || !navigatorState.lines.length) {
      navigatorState.lastProcessedIndex = -1;
      navigatorState.lastProcessedSku = '';
      return;
    }
    if (navigatorState.lastProcessedSku) {
      const matchIdx = navigatorState.lines.findIndex(
        line => line && line.sku === navigatorState.lastProcessedSku && line.flag === '✅'
      );
      if (matchIdx >= 0) {
        navigatorState.lastProcessedIndex = matchIdx;
        return;
      }
    }
    for (let i = navigatorState.lines.length - 1; i >= 0; i -= 1) {
      const line = navigatorState.lines[i];
      if (line && line.flag === '✅') {
        navigatorState.lastProcessedIndex = i;
        navigatorState.lastProcessedSku = line.sku;
        return;
      }
    }
    navigatorState.lastProcessedIndex = -1;
    navigatorState.lastProcessedSku = '';
  }

  function getNavLineRange(idx) {
    if (!navTextarea) return null;
    const lines = navTextarea.value.split('\n');
    if (idx < 0 || idx >= lines.length) return null;
    let offset = 0;
    for (let i = 0; i < idx; i += 1) {
      offset += lines[i].length + 1;
    }
    const length = lines[idx].length;
    return { start: offset, end: offset + length };
  }

  function scrollNavTextareaToIndex(idx) {
    if (!navTextarea || idx == null || idx < 0) return;
    const styles = getComputedStyle(navTextarea);
    const lineHeight = parseFloat(styles.lineHeight) || NAV_LINE_HEIGHT;
    const paddingTop = parseFloat(styles.paddingTop) || 0;
    const viewport = navTextarea.clientHeight || 0;
    const totalContentHeight = navTextarea.scrollHeight || 0;
    const targetLineTop = idx * lineHeight + paddingTop;
    let desiredTop = targetLineTop - (viewport / 2) + (lineHeight / 2);
    desiredTop = Math.max(0, desiredTop);
    const maxScroll = Math.max(0, totalContentHeight - viewport);
    navTextarea.scrollTop = Math.min(desiredTop, maxScroll);
  }

  function focusNavLine(idx, { select = false } = {}) {
    if (!navTextarea || idx == null || idx < 0) return;
    if (!panel || panel.style.display !== 'flex') return;
    scrollNavTextareaToIndex(idx);
    const range = getNavLineRange(idx);
    if (!range) return;
    try {
      navTextarea.focus();
      const start = range.start;
      const end = select ? range.end : range.start;
      navTextarea.setSelectionRange(start, end);
    } catch (err) {
      console.warn('[PDW] cannot focus nav line', err);
    }
    updateNavHighlight();
  }

  function cancelNavigatorRunTimer() {
    if (navigatorRunTimer) {
      clearTimeout(navigatorRunTimer);
      navigatorRunTimer = null;
    }
  }

  function scheduleNavigatorRun(delayMs = 0) {
    cancelNavigatorRunTimer();
    const clamped = Math.max(0, delayMs);
    nextRunReadyAt = clamped ? now() + clamped : 0;
    navigatorRunTimer = setTimeout(() => {
      navigatorRunTimer = null;
      if (!navigatorState.running) return;
      runNavigatorEngine();
    }, clamped);
  }

  function getBackupPayload(pretty = true) {
    return JSON.stringify(sharedState, null, pretty ? 2 : 0);
  }

  function refreshBackupTextarea() {
    if (!backupTextarea) return;
    sharedState.products = storeData;
    sharedState.navigator = navigatorState;
    backupTextarea.value = getBackupPayload(true);
  }

  function showBackupStatus(msg, mode = '') {
    if (!backupStatus) return;
    backupStatus.textContent = msg || '';
    backupStatus.classList.remove('ok', 'warn');
    if (mode) backupStatus.classList.add(mode);
  }

  function setConfigVisible(visible) {
    configVisible = visible;
    if (configBody) configBody.classList.toggle('hidden', !visible);
    if (backupApplyBtn) backupApplyBtn.disabled = !visible;
    if (configTitleLabel) configTitleLabel.textContent = 'Конфигурация с данными товаров';
    if (configToggleBtn) configToggleBtn.classList.toggle('active', visible);
    if (visible) {
      refreshBackupTextarea();
      showBackupStatus('');
    }
  }

  async function copyConfigJson() {
    refreshBackupTextarea();
    const payload = backupTextarea ? backupTextarea.value : getBackupPayload(true);
    const ok = await copyTextAdvanced(payload);
    showBackupStatus(ok ? 'JSON скопирован' : 'не удалось скопировать', ok ? 'ok' : 'warn');
  }

  function downloadConfigJson() {
    try {
      refreshBackupTextarea();
      const payload = backupTextarea ? backupTextarea.value : getBackupPayload(true);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      a.href = url;
      a.download = `pdw-config-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setFooterStatus('конфигурация сохранена', 'ok');
    } catch (err) {
      console.warn('[PDW] download config failed', err);
      setFooterStatus('не удалось сохранить конфигурацию', 'warn');
    }
  }

  function triggerConfigFileSelection() {
    if (!configFileInput) return;
    configFileInput.value = '';
    configFileInput.click();
  }

  function handleConfigFileSelected(event) {
    const input = event && event.target ? event.target : configFileInput;
    if (!input || !input.files || !input.files.length) return;
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      const text = e && e.target ? e.target.result : reader.result;
      if (!text) {
        setFooterStatus('файл пуст', 'warn');
        return;
      }
      setConfigVisible(true);
      if (backupTextarea) backupTextarea.value = text;
      showBackupStatus('Файл загружен', 'ok');
      setFooterStatus('конфигурация загружена', 'ok');
    };
    reader.onerror = () => {
      console.warn('[PDW] cannot read config file', reader.error);
      setFooterStatus('не удалось прочитать файл', 'warn');
    };
    reader.readAsText(file);
  }

  function importBackupJson() {
    if (!backupTextarea) return;
    try {
      const parsed = JSON.parse(backupTextarea.value || '');
      if (!parsed || typeof parsed !== 'object') throw new Error('неверный формат');
      const importedStore = normalizeStore(parsed.products);
      const importedNavigator = normalizeNavigator(parsed.navigator);
      importedNavigator.lines = sanitizeNavigatorLines(importedNavigator.lines);
      importedNavigator.running = false;
      importedNavigator.stage = 'idle';
      importedNavigator.awaitingParser = false;
      importedNavigator.pendingSku = '';
      sharedState = { products: importedStore, navigator: importedNavigator };
      storeData = importedStore;
      navigatorState = importedNavigator;
      navigatorState.delayPlan = Array.isArray(navigatorState.delayPlan) ? navigatorState.delayPlan : [];
      refreshLastProcessedMarker();
      setNavNextSku('');
      persistSharedState(sharedState);
      renderStorageList();
      renderNavTextarea();
      navEnsureDelaySettings();
      updateNavButtonUi();
      updateNavToggleUi();
      updateNavCount();
      setNavStatus('база импортирована');
      updateNavPill('pause');
      updateLauncherStatus('ready');
      showBackupStatus('Импорт выполнен', 'ok');
    } catch (err) {
      console.error('[PDW] import error', err);
      showBackupStatus(`Ошибка: ${err.message}`, 'warn');
    }
  }

  function setFooterStatus(text, mode = '', options = {}) {
    if (!status) return;
    const opts = options || {};
    const persist = !!opts.persist;
    const highlight = !!opts.highlight;
    status.textContent = text || '';
    status.classList.remove('ok', 'warn', 'highlight');
    if (mode) status.classList.add(mode);
    if (highlight) status.classList.add('highlight');
    if (footerStatusTimer) {
      clearTimeout(footerStatusTimer);
      footerStatusTimer = null;
    }
    if (text && !persist) {
      footerStatusTimer = setTimeout(() => {
        footerStatusTimer = null;
        if (status) {
          status.textContent = '';
          status.classList.remove('ok', 'warn', 'highlight');
        }
      }, 6000);
    }
  }

  function parseSkuInput(text) {
    return String(text || '')
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(Boolean)
      .map(line =>
        line
          .replace(/^[✅❌🔄]+\s*/u, '')
          .replace(/^[\-–—\s]+/, '')
          .trim()
      )
      .filter(Boolean);
  }

  function reorderLinesByList(orderList, { allowNew = false } = {}) {
    const result = [];
    const seen = new Set();
    const map = new Map();
    navigatorState.lines.forEach(line => {
      if (line && line.sku) map.set(line.sku, line);
    });
    let added = 0;
    for (const raw of orderList) {
      const sku = raw.trim();
      if (!sku || seen.has(sku)) continue;
      const existing = map.get(sku);
      if (existing) {
        result.push(existing);
      } else if (allowNew) {
        result.push({ sku, flag: '' });
        added += 1;
      } else {
        continue;
      }
      seen.add(sku);
    }
    for (const line of navigatorState.lines) {
      if (!line || seen.has(line.sku)) continue;
      result.push(line);
    }
    return { lines: result, added };
  }

  function openSkuTools(mode) {
    if (!skuToolsPane || !navTextareaWrapper) return;
    closeSkuTools();
    skuToolsMode = mode;
    skuToolsPane.classList.remove('hidden');
    navTextareaWrapper.classList.add('split');
    if (skuToolsTextarea) {
      skuToolsTextarea.value = '';
      skuToolsTextarea.focus();
    }
    if (skuToolsTitle) {
      skuToolsTitle.textContent = mode === 'add' ? 'Добавить артикулы' : 'Сортировать артикулы';
    }
  }

  function closeSkuTools() {
    skuToolsMode = '';
    if (skuToolsPane) skuToolsPane.classList.add('hidden');
    if (navTextareaWrapper) navTextareaWrapper.classList.remove('split');
  }

  function applySkuTools() {
    if (!skuToolsMode) return;
    const list = parseSkuInput(skuToolsTextarea ? skuToolsTextarea.value : '');
    if (!list.length) {
      setFooterStatus('список пуст', 'warn');
      return;
    }
    const allowNew = skuToolsMode === 'add';
    const { lines, added } = reorderLinesByList(list, { allowNew });
    if (!lines.length) {
      setFooterStatus('список не изменён', 'warn');
      closeSkuTools();
      return;
    }
    navigatorState.lines = sanitizeNavigatorLines(lines);
    navigatorState.index = navComputeStartIndex();
    navigatorState.currentSku = navigatorState.lines[navigatorState.index]?.sku || '';
    navigatorState.delayPlan = [];
    renderNavTextarea();
    persistNavigator();
    updateNavButtonUi();
    updateNavCount();
    if (navigatorState.running) rebuildDelayPlan();
    if (allowNew) {
      const msg = added ? `добавлено ${added} новых артикулов` : 'новых артикулов нет';
      setFooterStatus(msg, added ? 'ok' : '');
    } else {
      setFooterStatus('список отсортирован', 'ok');
    }
    closeSkuTools();
  }

  function parseNavigatorTextarea(text) {
    return String(text || '')
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(Boolean)
      .map(line => {
        let flag = '';
        let payload = line;
        if (payload.startsWith('✅')) {
          flag = '✅';
          payload = payload.slice('✅'.length).trim();
        } else if (payload.startsWith('❌')) {
          flag = '❌';
          payload = payload.slice('❌'.length).trim();
        } else if (payload.startsWith('🔄')) {
          flag = '🔄';
          payload = payload.slice('🔄'.length).trim();
        }
        payload = payload.replace(/^[\-–—\s]+/, '').trim();
        return { sku: payload, flag };
      });
  }

  function serializeNavigatorLines(lines) {
    return (lines || []).map(({ sku, flag }) => `${flag ? flag + ' ' : ''}${sku}`).join('\n');
  }

  function renderNavTextarea() {
    if (!navTextarea) return;
    navTextareaLock = true;
    navTextarea.value = serializeNavigatorLines(navigatorState.lines);
    navTextareaLock = false;
    if (!navigatorState.lines.length) {
      navigatorState.lastHighlightIndex = -1;
    } else if (
      typeof navigatorState.lastHighlightIndex === 'number' &&
      (navigatorState.lastHighlightIndex < 0 || navigatorState.lastHighlightIndex >= navigatorState.lines.length)
    ) {
      navigatorState.lastHighlightIndex = -1;
    }
    refreshLastProcessedMarker();
    updateNavCount();
    updateNavHighlight();
  }

  function getHighlightIndex() {
    const idx = typeof navigatorState.lastHighlightIndex === 'number' ? navigatorState.lastHighlightIndex : -1;
    if (idx >= 0 && idx < navigatorState.lines.length) return idx;
    const fallback = navigatorState.lastProcessedIndex;
    if (fallback >= 0 && fallback < navigatorState.lines.length) return fallback;
    return -1;
  }

  function updateNavHighlight() {
    if (!navLineHighlight || !navTextarea) return;
    const highlightIdx = getHighlightIndex();
    if (highlightIdx < 0) {
      navLineHighlight.style.display = 'none';
      return;
    }
    const styles = getComputedStyle(navTextarea);
    const lineHeight = parseFloat(styles.lineHeight) || NAV_LINE_HEIGHT;
    const paddingTop = parseFloat(styles.paddingTop) || 10;
    const paddingLeft = parseFloat(styles.paddingLeft) || 10;
    const paddingRight = parseFloat(styles.paddingRight) || 10;
    const scrollTop = navTextarea.scrollTop || 0;
    
    // Позиция строки в тексте
    const lineTop = highlightIdx * lineHeight + paddingTop;
    // Видимая позиция с учетом скролла (относительно видимой области textarea)
    const visibleTop = lineTop - scrollTop;
    
    // Показываем подсветку только если строка видима в области textarea
    const textareaHeight = navTextarea.clientHeight;
    if (visibleTop < -lineHeight || visibleTop > textareaHeight + lineHeight) {
      navLineHighlight.style.display = 'none';
      return;
    }
    
    // Позиционируем относительно wrapper, учитывая границы textarea
    navLineHighlight.style.top = `${visibleTop}px`;
    navLineHighlight.style.left = `${paddingLeft}px`;
    navLineHighlight.style.right = `${paddingRight}px`;
    navLineHighlight.style.height = `${lineHeight}px`;
    navLineHighlight.style.display = 'block';
  }

  function navFirstIndex(flag) {
    return navigatorState.lines.findIndex(line => line.flag === flag);
  }

  function navNextPendingIndex(from = 0) {
    for (let i = Math.max(0, from); i < navigatorState.lines.length; i += 1) {
      if (isLinePending(navigatorState.lines[i])) return i;
    }
    for (let i = 0; i < navigatorState.lines.length; i += 1) {
      if (isLinePending(navigatorState.lines[i])) return i;
    }
    return -1;
  }

  function navComputeStartIndex() {
    const inWork = navFirstIndex('🔄');
    if (inWork >= 0) return inWork;
    const pending = navigatorState.lines.findIndex(line => isLinePending(line));
    return pending >= 0 ? pending : 0;
  }

  function setNavStatus(msg) {
    navigatorState.lastMsg = msg || '';
    if (navStatusEl) navStatusEl.textContent = navigatorState.lastMsg;
    persistNavigator();
  }

  function setNavNextSku(sku, isActive = false) {
    if (!navNextHint) return;
    if (!sku) {
      navNextHint.textContent = '';
      navNextHint.classList.remove('active');
      return;
    }
    navNextHint.textContent = `➡️ ${sku}`;
    navNextHint.classList.toggle('active', !!isActive);
  }

  function updateNavPill(mode) {
    if (!navStatusPill) return;
    navStatusPill.className = 'status-pill';
    if (mode === 'run') navStatusPill.textContent = 'в работе';
    else if (mode === 'wait') { navStatusPill.textContent = 'ждём карточку'; navStatusPill.classList.add('warn'); }
    else if (mode === 'error') { navStatusPill.textContent = 'ошибка'; navStatusPill.classList.add('error'); }
    else navStatusPill.textContent = 'пауза';
  }

  function getBaseDelaySeconds() {
    const value = typeof navigatorState.delaySeconds === 'number' ? navigatorState.delaySeconds : DEFAULT_DELAY_SEC;
    return Math.max(MIN_DELAY_SEC, value);
  }

  function getJitterSeconds() {
    const value = typeof navigatorState.jitterSeconds === 'number' ? navigatorState.jitterSeconds : DEFAULT_JITTER_SEC;
    return Math.max(0, value);
  }

  function randomDelayMs() {
    const baseSeconds = getBaseDelaySeconds();
    const jitterSeconds = getJitterSeconds();
    const delta = jitterSeconds ? (Math.random() * jitterSeconds * 2 - jitterSeconds) : 0;
    const totalSeconds = Math.max(MIN_DELAY_SEC, baseSeconds + delta);
    return Math.max(MIN_DELAY_MS, Math.round(totalSeconds * 1000));
  }

  function rebuildDelayPlan() {
    const pendingLines = navigatorState.lines.filter(line => line && line.sku && isLinePending(line));
    const currentSku = navigatorState.lines[navigatorState.index]?.sku || '';
    const plan = [];
    let skipped = false;
    for (const line of pendingLines) {
      if (!skipped) {
        if (!currentSku || line.sku === currentSku) {
          skipped = true;
          continue;
        }
      }
      plan.push({ sku: line.sku, ms: randomDelayMs() });
    }
    navigatorState.delayPlan = plan;
    persistNavigator();
  }

  function extendDelayPlanForFuture() {
    if (!Array.isArray(navigatorState.delayPlan)) navigatorState.delayPlan = [];
    let updated = false;
    const planSkus = new Set(navigatorState.delayPlan.map(entry => entry && entry.sku).filter(Boolean));
    const futureSkus = [];
    const currentSku = navigatorState.lines[navigatorState.index]?.sku || '';
    let skipped = false;
    for (const line of navigatorState.lines) {
      if (!line || !line.sku || !isLinePending(line)) continue;
      if (!skipped) {
        if (!currentSku || line.sku === currentSku) {
          skipped = true;
          continue;
        }
      }
      futureSkus.push(line.sku);
    }
    const futureSet = new Set(futureSkus);
    const filteredPlan = navigatorState.delayPlan.filter(entry => entry && futureSet.has(entry.sku));
    if (filteredPlan.length !== navigatorState.delayPlan.length) {
      updated = true;
    }
    navigatorState.delayPlan = filteredPlan;
    planSkus.clear();
    navigatorState.delayPlan.forEach(entry => planSkus.add(entry.sku));
    for (const sku of futureSkus) {
      if (!planSkus.has(sku)) {
        navigatorState.delayPlan.push({ sku, ms: randomDelayMs() });
        updated = true;
      }
    }
    if (updated) persistNavigator();
  }

  function consumeNextDelayMs() {
    if (Array.isArray(navigatorState.delayPlan) && navigatorState.delayPlan.length) {
      const entry = navigatorState.delayPlan.shift();
      persistNavigator();
      if (entry && entry.ms) return entry.ms;
    }
    return randomDelayMs();
  }

  function getRemainingEtaMs({ preciseOnly = false } = {}) {
    if (Array.isArray(navigatorState.delayPlan) && navigatorState.delayPlan.length) {
      return navigatorState.delayPlan.reduce((acc, entry) => acc + (entry && entry.ms ? entry.ms : 0), 0);
    }
    if (preciseOnly) return 0;
    const pending = navigatorState.lines.filter(line => isLinePending(line)).length;
    if (!pending) return 0;
    return pending * getBaseDelaySeconds() * 1000;
  }

  function formatEtaShort(ms) {
    if (!ms || ms <= 0) return '—';
    const totalMinutes = Math.ceil(ms / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (!hours) return `${minutes}min`;
    return `${hours}h ${String(minutes).padStart(2, '0')}min`;
  }

  function formatSummaryRow(icon, value, label) {
    return value != null ? `${icon} ${value}${label ? ` ${label}` : ''}` : '';
  }

  function getNavSummaryStats() {
    const total = navigatorState.lines.length || 0;
    const done = navigatorState.lines.filter(line => line.flag === '✅').length;
    const failed = navigatorState.lines.filter(line => line.flag === '❌').length;
    const pending = Math.max(0, total - done - failed);
    const etaMs = pending ? getRemainingEtaMs() : 0;
    const etaText = etaMs ? formatEtaShort(etaMs) : '—';
    return { total, done, failed, pending, etaMs, etaText };
  }

  function shouldShowEta(stats) {
    if (!stats || !stats.total) return false;
    if (navigatorState.running) return true;
    const hasActive = navigatorState.lines.some(line => line && line.flag === '🔄');
    if (hasActive) return true;
    return stats.pending > 0;
  }

  function formatNavSummary(stats, { includeEta = true } = {}) {
    if (!stats || !stats.total) return '';
    const summaryParts = [
      formatSummaryRow('🔖', stats.total, 'артикулов'),
      formatSummaryRow('✅', stats.done, ''),
      formatSummaryRow('❌', stats.failed, '')
    ];
    if (includeEta) {
      summaryParts.push(formatSummaryRow('⌛️', stats.pending, ''));
      summaryParts.push(formatSummaryRow('🕐', stats.etaText, ''));
    }
    return summaryParts.filter(Boolean).join(' | ');
  }

  function updateNavButtonUi() {
    const stats = getNavSummaryStats();
    const showEta = shouldShowEta(stats);
    const summaryText = formatNavSummary(stats, { includeEta: showEta });
    if (navEtaEl) {
      navEtaEl.textContent = showEta ? `🕐 ${stats.etaText}` : '';
    }
    const btnText = summaryText || 'Навигатор — нет списка';
    navBtn.textContent = btnText;
  }

  function updateNavCount() {
    if (!navCountEl) return;
    const stats = getNavSummaryStats();
    const showEta = shouldShowEta(stats);
    navCountEl.textContent = formatNavSummary(stats, { includeEta: showEta });
  }

  function updateNavToggleUi() {
    if (navToggleBtn) navToggleBtn.textContent = navigatorState.running ? 'Пауза' : 'Запустить';
  }

  function updateNavDelayHint() {
    if (!navTempoEl) return;
    const base = getBaseDelaySeconds();
    const jitter = getJitterSeconds();
    const label = jitter ? `${base}s ± ${jitter}s` : `${base}s`;
    if (navTempoEl) navTempoEl.textContent = `мин. ${MIN_DELAY_SEC}s`;
  }

  function navUpdateDelaySeconds(val) {
    const parsed = parseFloat(String(val ?? '').replace(',', '.'));
    const fallback = typeof navigatorState.delaySeconds === 'number' ? navigatorState.delaySeconds : DEFAULT_DELAY_SEC;
    const next = Math.max(MIN_DELAY_SEC, Number.isFinite(parsed) ? parsed : fallback);
    navigatorState.delaySeconds = next;
    if (navDelayInput && navDelayInput.value !== String(next)) {
      navDelayInput.value = String(next);
    }
    persistNavigator();
    updateNavDelayHint();
    updateNavButtonUi();
  }

  function navUpdateJitterSeconds(val) {
    const parsed = parseFloat(String(val ?? '').replace(',', '.'));
    const fallback = typeof navigatorState.jitterSeconds === 'number' ? navigatorState.jitterSeconds : DEFAULT_JITTER_SEC;
    const next = Math.max(0, Number.isFinite(parsed) ? parsed : fallback);
    navigatorState.jitterSeconds = next;
    if (navJitterInput && navJitterInput.value !== String(next)) {
      navJitterInput.value = String(next);
    }
    persistNavigator();
    updateNavDelayHint();
    updateNavButtonUi();
  }

  function navEnsureDelaySettings() {
    navUpdateDelaySeconds(navigatorState.delaySeconds);
    navUpdateJitterSeconds(navigatorState.jitterSeconds);
  }

  function navIngestTextarea() {
    if (!navTextarea) return;
    const parsed = parseNavigatorTextarea(navTextarea.value);
    navigatorState.lines = sanitizeNavigatorLines(parsed);
    refreshLastProcessedMarker();
    navigatorState.index = navComputeStartIndex();
    navigatorState.currentSku = navigatorState.lines[navigatorState.index]?.sku || '';
    if (!navigatorState.running) {
      setNavNextSku('');
      navigatorState.delayPlan = [];
    } else {
      rebuildDelayPlan();
    }
    persistNavigator();
    updateNavButtonUi();
    updateNavCount();
    updateNavHighlight();
  }

  function prepareNavigatorLinesForRun() {
    navIngestTextarea();
    if (!navigatorState.lines.length) return false;
    let mutated = false;
    navigatorState.lines = sanitizeNavigatorLines(
      navigatorState.lines.map(line => {
        if (!line || !line.sku) return line;
      const hasEntry = !!getStoreEntry(line.sku);
        if (hasEntry && line.flag !== '✅') {
          mutated = true;
          return { sku: line.sku, flag: '✅' };
        }
        if (!hasEntry && line.flag === '✅') {
          mutated = true;
          return { sku: line.sku, flag: '' };
        }
        if (line.flag === '🔄') {
          mutated = true;
          return { sku: line.sku, flag: '' };
        }
        return line;
      })
    );
    refreshLastProcessedMarker();
    navigatorState.index = navComputeStartIndex();
    navigatorState.currentSku = navigatorState.lines[navigatorState.index]?.sku || '';
    navigatorState.delayPlan = [];
    renderNavTextarea();
    persistNavigator();
    updateNavButtonUi();
    updateNavCount();
    return mutated;
  }

  function setNavFlagAt(idx, flag) {
    if (!navigatorState.lines[idx]) return;
    const sku = navigatorState.lines[idx].sku;
    navigatorState.lines[idx].flag = flag;
    const shouldFocus = flag === '✅' || flag === '❌';
    if (flag === '✅') {
      navigatorState.lastProcessedIndex = idx;
      navigatorState.lastProcessedSku = sku;
      navigatorState.lastHighlightIndex = idx;
    } else if (navigatorState.lastProcessedSku === sku) {
      refreshLastProcessedMarker();
    }
    if (flag === '❌') {
      navigatorState.lastHighlightIndex = idx;
    } else if (!flag && navigatorState.lastHighlightIndex === idx) {
      navigatorState.lastHighlightIndex = -1;
    }
    renderNavTextarea();
    if (shouldFocus) focusNavLine(idx, { select: flag === '❌' });
    if ((flag === '✅' || flag === '❌') && sku && Array.isArray(navigatorState.delayPlan) && navigatorState.delayPlan.length) {
      navigatorState.delayPlan = navigatorState.delayPlan.filter(entry => entry && entry.sku !== sku);
    }
    persistNavigator();
    updateNavButtonUi();
    updateNavCount();
  }

  function pauseNavigator(message = 'пауза') {
    navigatorState.running = false;
    navigatorState.stage = 'idle';
    navigatorState.awaitingParser = false;
    navigatorState.pendingSku = '';
    nextRunReadyAt = 0;
    cancelNavigatorRunTimer();
    setNavNextSku('');
    navigatorState.delayPlan = [];
    persistNavigator();
    updateNavToggleUi();
    updateNavButtonUi();
    updateNavPill('pause');
    setNavStatus(message);
  }

  function startNavigator() {
    const normalized = prepareNavigatorLinesForRun();
    if (!navigatorState.lines.length) {
      setNavStatus('список пуст');
      updateNavButtonUi();
      return;
    }
    if (navigatorState.lines.every(isLineCompleted)) {
      setNavStatus('все артикулы уже отмечены');
      updateNavButtonUi();
      return;
    }
    if (normalized) setNavStatus('список синхронизирован с базой');
    navigatorState.running = true;
    navigatorState.stage = 'openSearch';
    navigatorState.index = navComputeStartIndex();
    navigatorState.currentSku = navigatorState.lines[navigatorState.index]?.sku || navigatorState.lines[0].sku;
    navigatorState.awaitingParser = false;
    navigatorState.pendingSku = '';
    persistNavigator();
    rebuildDelayPlan();
    updateNavToggleUi();
    updateNavButtonUi();
    updateNavPill('run');
    openPanel('nav');
    setNavNextSku('');
    const focusIdx = navigatorState.lastProcessedIndex >= 0 ? navigatorState.lastProcessedIndex : navigatorState.index;
    if (focusIdx >= 0) focusNavLine(focusIdx);
    scheduleNavigatorRun(0);
  }

  async function runNavigatorEngine() {
    if (!navigatorState.running) return;
    if (nextRunReadyAt && now() < nextRunReadyAt) {
      scheduleNavigatorRun(nextRunReadyAt - now());
      return;
    }
    nextRunReadyAt = 0;
    openPanel('nav');

    if (!navigatorState.lines.length) {
      setNavNextSku('');
      setNavStatus('список пуст');
      pauseNavigator('пауза');
      return;
    }

    if (navigatorState.index < 0 || navigatorState.index >= navigatorState.lines.length) {
      navigatorState.index = navComputeStartIndex();
      navigatorState.currentSku = navigatorState.lines[navigatorState.index]?.sku || '';
      persistNavigator();
      focusNavLine(navigatorState.lastProcessedIndex >= 0 ? navigatorState.lastProcessedIndex : navigatorState.index);
    }

    if (navigatorState.lines.every(isLineCompleted)) {
      setNavNextSku('');
      pauseNavigator('готово');
      return;
    }

    const current = navigatorState.lines[navigatorState.index];
    if (!current || !current.sku) {
      navigatorState.index = navComputeStartIndex();
      navigatorState.currentSku = navigatorState.lines[navigatorState.index]?.sku || '';
      persistNavigator();
      focusNavLine(navigatorState.lastProcessedIndex >= 0 ? navigatorState.lastProcessedIndex : navigatorState.index);
      setNavNextSku('');
      scheduleNavigatorRun(200);
      return;
    }

    const sku = current.sku;
    if (current.flag !== '🔄') setNavFlagAt(navigatorState.index, '🔄');
    focusNavLine(navigatorState.lastProcessedIndex >= 0 ? navigatorState.lastProcessedIndex : navigatorState.index);

    if (navigatorState.stage === 'idle' || navigatorState.stage === 'openSearch') {
      setNavNextSku(sku, true);
      updateNavPill('run');
      setNavStatus(`поиск: ${sku}`);
      navigatorState.lastStartAt = now();
      persistNavigator();

      const searchBtn = document.querySelector(SEARCH_BUTTON_SEL) || await waitFor(SEARCH_BUTTON_SEL, 1500);
      if (searchBtn) searchBtn.click();

      const input = document.querySelector(SEARCH_INPUT_SEL) || await waitFor(SEARCH_INPUT_SEL, 3000);
      if (!input) {
        location.assign(`/search/?q=${encodeURIComponent(sku)}`);
        navigatorState.stage = 'navigateProduct';
        persistNavigator();
        return;
      }
      input.value = sku;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const form = input.closest('form');
      if (form) form.submit();
      else input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, which: 13, bubbles: true }));
      navigatorState.stage = 'navigateProduct';
      persistNavigator();
      return;
    }

    if (navigatorState.stage === 'navigateProduct') {
      if (detectSearchNotFoundAlert()) {
        handleSkuNotFound(sku);
        return;
      }
      let link = findResultLinkBySku(sku);
      if (!link) {
        link = await waitFor(() => findResultLinkBySku(sku), 2500);
        if (!link && detectSearchNotFoundAlert()) {
          handleSkuNotFound(sku);
          return;
        }
      }
      if (link) {
        setNavStatus(`открываю: ${sku}`);
        navigatorState.stage = 'waitProduct';
        navigatorState.awaitingParser = true;
        navigatorState.pendingSku = sku;
        persistNavigator();
        updateNavPill('wait');
        const href = link.getAttribute('href');
        if (href) location.assign(href);
        else link.click();
        if (parserWaitTimer) clearTimeout(parserWaitTimer);
        parserWaitTimer = setTimeout(() => {
          if (!navigatorState.awaitingParser || navigatorState.pendingSku !== sku) return;
          navigatorState.awaitingParser = false;
          navigatorState.pendingSku = '';
          persistNavigator();
          updateNavPill('error');
          setNavStatus('таймаут парсера');
          navFinishAndPlanNext();
        }, 15000);
        return;
      }
      setNavStatus(`не найдено: ${sku}`);
      navFinishAndPlanNext();
      return;
    }

    if (navigatorState.stage === 'waitProduct') {
      updateNavPill('wait');
      navigatorState.awaitingParser = true;
      navigatorState.pendingSku = sku;
      persistNavigator();
      setNavStatus('ждём карточку...');
      if (parserWaitTimer) clearTimeout(parserWaitTimer);
      parserWaitTimer = setTimeout(() => {
        if (!navigatorState.awaitingParser || navigatorState.pendingSku !== sku) return;
        navigatorState.awaitingParser = false;
        navigatorState.pendingSku = '';
        persistNavigator();
        updateNavPill('error');
        setNavStatus('парсер не ответил');
        navFinishAndPlanNext();
      }, 15000);
      return;
    }

    navigatorState.stage = 'openSearch';
    persistNavigator();
    scheduleNavigatorRun(0);
  }

  function computeNextDelayMs() {
    return consumeNextDelayMs();
  }

  function navFinishAndPlanNext({ keepFlag = false, delayOverrideMs = null } = {}) {
    if (parserWaitTimer) {
      clearTimeout(parserWaitTimer);
      parserWaitTimer = null;
    }
    setNavNextSku('');
    if (!keepFlag && navigatorState.index >= 0 && navigatorState.index < navigatorState.lines.length) {
      setNavFlagAt(navigatorState.index, '✅');
    }
    const nextIdx = navNextPendingIndex(navigatorState.index + 1);
    if (nextIdx === -1) {
      pauseNavigator('готово');
      return;
    }
    navigatorState.index = nextIdx;
    navigatorState.currentSku = navigatorState.lines[nextIdx].sku;
    navigatorState.stage = 'openSearch';
    persistNavigator();
    if (navigatorState.lastProcessedIndex >= 0) focusNavLine(navigatorState.lastProcessedIndex);
    extendDelayPlanForFuture();
    updateNavButtonUi();
    updateNavCount();
    if (!navigatorState.running) return;
    const waitMs = delayOverrideMs != null ? delayOverrideMs : computeNextDelayMs();
    scheduleNavigatorRun(waitMs);
  }

  function handleSkuNotFound(sku) {
    if (!sku) return;
    const idx = navigatorState.lines.findIndex(line => line && line.sku === sku);
    if (idx >= 0 && navigatorState.lines[idx].flag !== '❌') {
      setNavFlagAt(idx, '❌');
    }
    navigatorState.awaitingParser = false;
    navigatorState.pendingSku = '';
    navigatorState.stage = 'openSearch';
    persistNavigator();
    updateNavPill('warn');
    setNavStatus(`не найдено: ${sku}`);
    navFinishAndPlanNext({ keepFlag: true, delayOverrideMs: 2000 });
  }

  function handleNavigatorParsedSku(sku, hasData) {
    if (!sku) return;
    const idx = navigatorState.lines.findIndex(line => line.sku === sku);
    if (idx >= 0) setNavFlagAt(idx, '✅');
    if (navigatorState.awaitingParser && navigatorState.pendingSku === sku) {
      navigatorState.awaitingParser = false;
      navigatorState.pendingSku = '';
      persistNavigator();
      updateNavPill('run');
      setNavStatus(hasData ? `товар ${sku} сохранён` : `нет данных: ${sku}`);
      navFinishAndPlanNext({ keepFlag: true });
    }
  }

  function attachNavigatorHandlers() {
    if (navToggleBtn) {
      navToggleBtn.addEventListener('click', () => {
        if (navigatorState.running) pauseNavigator('пауза');
        else startNavigator();
      });
    }
    navBtn.addEventListener('click', () => {
      if (navigatorState.running) pauseNavigator('пауза');
      else startNavigator();
    });
    if (navResetBtn) {
      navResetBtn.addEventListener('click', () => {
        navigatorState.lines = navigatorState.lines.map(line => ({ sku: line.sku, flag: '' }));
        navigatorState.index = 0;
        navigatorState.currentSku = navigatorState.lines[0]?.sku || '';
        navigatorState.stage = 'idle';
        navigatorState.running = false;
        navigatorState.awaitingParser = false;
        navigatorState.pendingSku = '';
        navigatorState.delayPlan = [];
        navigatorState.lastHighlightIndex = -1;
        refreshLastProcessedMarker();
        renderNavTextarea();
        navEnsureDelaySettings();
        setNavNextSku('');
        persistNavigator();
        updateNavButtonUi();
        updateNavToggleUi();
        updateNavPill('pause');
        setNavStatus('прогресс сброшен');
      });
    }
    if (navDelayInput) {
      navDelayInput.addEventListener('change', () => navUpdateDelaySeconds(navDelayInput.value));
      navDelayInput.addEventListener('blur', () => navUpdateDelaySeconds(navDelayInput.value));
    }
    if (navJitterInput) {
      navJitterInput.addEventListener('change', () => navUpdateJitterSeconds(navJitterInput.value));
      navJitterInput.addEventListener('blur', () => navUpdateJitterSeconds(navJitterInput.value));
    }
    if (navTextarea) {
      navTextarea.addEventListener('input', () => {
        if (navTextareaLock) return;
        if (navInputTimer) clearTimeout(navInputTimer);
        navInputTimer = setTimeout(() => navIngestTextarea(), 400);
      });
      navTextarea.addEventListener('scroll', () => {
        if (navTextareaLock) return;
        updateNavHighlight();
      });
    }
  }

  function setupConfigUi() {
    if (configToggleBtn) {
      configToggleBtn.addEventListener('click', () => setConfigVisible(!configVisible));
    }
    if (configCopyBtn) {
      configCopyBtn.addEventListener('click', copyConfigJson);
    }
    if (configDownloadBtn) {
      configDownloadBtn.addEventListener('click', downloadConfigJson);
    }
    if (configUploadBtn) {
      configUploadBtn.addEventListener('click', triggerConfigFileSelection);
    }
    if (configFileInput) {
      configFileInput.addEventListener('change', handleConfigFileSelected);
    }
    if (backupApplyBtn) {
      backupApplyBtn.addEventListener('click', importBackupJson);
    }
    if (addSkuBtn) {
      addSkuBtn.addEventListener('click', () => openSkuTools('add'));
    }
    if (sortSkuBtn) {
      sortSkuBtn.addEventListener('click', () => openSkuTools('sort'));
    }
    if (skuToolsApplyBtn) {
      skuToolsApplyBtn.addEventListener('click', applySkuTools);
    }
    if (skuToolsCancelBtn) {
      skuToolsCancelBtn.addEventListener('click', closeSkuTools);
    }
    setConfigVisible(false);
  }

  function toggleUpdateSpinner(active) {
    if (!updateSpinnerHost) return;
    if (active) {
      if (!updateSpinnerInstance) {
        updateSpinnerInstance = new Spinner({
          color: '#6ef2b6',
          fadeColor: 'rgba(110,242,182,0.2)',
          lines: 12,
          length: 8,
          width: 4,
          radius: 10,
          speed: 1.2,
          scale: 0.7
        });
      }
      updateSpinnerHost.classList.add('active');
      updateSpinnerHost.classList.remove('hidden');
      updateSpinnerInstance.spin(updateSpinnerHost);
      if (updateRequestBtn) updateRequestBtn.style.display = 'none';
    } else {
      if (updateSpinnerInstance) updateSpinnerInstance.stop();
      updateSpinnerHost.classList.remove('active');
      updateSpinnerHost.classList.add('hidden');
      if (updateRequestBtn) updateRequestBtn.style.display = '';
    }
  }

  function initUpdateUi() {
    refreshVersionLabel();
    updateUpdateButtonUi();
    if (updateRequestBtn) {
      updateRequestBtn.addEventListener('click', handleUpdateButtonClick);
    }
    if (UPDATE_CONFIG.autoCheck && UPDATE_CONFIG.infoUrl) {
      const interval = Math.max(UPDATE_CONFIG.autoCheckIntervalMs || 0, 5 * 60 * 1000);
      if (!updateState.lastCheckedAt || now() - updateState.lastCheckedAt >= interval) {
        checkForUpdates({ silent: true });
      }
    }
  }

  function refreshVersionLabel() {
    if (!versionLabel) return;
    // Показываем только версию из манифеста (latest.json), скрываем техническую APP_VERSION
    const hasUpdate = updateState && updateState.available && updateState.latestVersion;
    if (!hasUpdate) {
      versionLabel.textContent = `v${APP_VERSION}`;
      versionLabel.title = 'Текущая версия';
      return;
    }
    // Извлекаем только версию из манифеста, убираем все лишнее
    let latestVer = String(updateState.latestVersion || '').trim();
    // Убираем все кроме цифр и точек
    latestVer = latestVer.replace(/[^0-9.]/g, '');
    // Убираем дублирование (если версия типа "4.24.2" -> "4.2")
    const parts = latestVer.split('.');
    if (parts.length > 2) {
      latestVer = parts.slice(0, 2).join('.');
    }
    if (latestVer && latestVer !== APP_VERSION) {
      versionLabel.textContent = `Доступно обновление: v${latestVer}`;
      versionLabel.title = updateState.notes || 'Доступна новая версия';
    } else {
      versionLabel.textContent = `v${APP_VERSION}`;
      versionLabel.title = 'Текущая версия';
    }
  }

  function updateUpdateButtonUi() {
    if (!updateRequestBtn) return;
    updateRequestBtn.classList.remove('btn-accent');
    updateRequestBtn.disabled = false;
    if (!UPDATE_CONFIG.infoUrl) {
      toggleUpdateSpinner(false);
      updateRequestBtn.textContent = 'Настроить обновления';
      updateRequestBtn.title = 'Укажите UPDATE_CONFIG.infoUrl';
      return;
    }
    if (updateState && updateState.checking) {
      toggleUpdateSpinner(true);
      updateRequestBtn.textContent = 'Проверяем...';
      updateRequestBtn.disabled = true;
      updateRequestBtn.title = 'Пожалуйста, подождите';
      return;
    }
    toggleUpdateSpinner(false);
    if (updateState && updateState.available && (updateState.downloadUrl || UPDATE_CONFIG.downloadUrl)) {
      let latestVer = String(updateState.latestVersion || '').trim().replace(/[^0-9.]/g, '');
      // Убираем дублирование версии (если "4.24.2" -> "4.2")
      const parts = latestVer.split('.');
      if (parts.length > 2) {
        latestVer = parts.slice(0, 2).join('.');
      }
      if (latestVer && latestVer !== APP_VERSION) {
        updateRequestBtn.textContent = `Установить обновление v${latestVer}`;
        updateRequestBtn.classList.add('btn-accent');
        updateRequestBtn.title = updateState.notes || 'Доступно обновление';
        return;
      }
    }
    updateRequestBtn.textContent = 'Запросить обновление';
    updateRequestBtn.title = 'Проверить актуальную версию';
  }

  function handleUpdateButtonClick() {
    if (!UPDATE_CONFIG.infoUrl && !(updateState && updateState.available)) {
      setFooterStatus('Укажите UPDATE_CONFIG.infoUrl, чтобы проверять обновления', 'warn', { persist: true });
      return;
    }
    if (updateState && updateState.available) {
      // Tampermonkey автоматически обновит скрипт через @updateURL
      // Просто показываем сообщение пользователю
      const latestVer = String(updateState.latestVersion || '').replace(/[^0-9.]/g, '');
      if (latestVer && latestVer !== APP_VERSION) {
        setFooterStatus(`Обновление v${latestVer} будет установлено автоматически при следующей проверке Tampermonkey`, 'ok', { persist: true });
      }
      return;
    }
    checkForUpdates();
  }

  async function checkForUpdates({ silent = false } = {}) {
    if (!UPDATE_CONFIG.infoUrl) {
      if (!silent) setFooterStatus('URL проверки обновлений не указан', 'warn', { persist: true });
      return;
    }
    if (updateState.checking) return;
    updateState.checking = true;
    updateUpdateButtonUi();
    if (!silent) setFooterStatus('проверяем обновления...');
    try {
      const info = await fetchUpdateInfo(UPDATE_CONFIG.infoUrl);
      updateState.lastCheckedAt = now();
      let versionStr = String(info.version || APP_VERSION).trim().replace(/[^0-9.]/g, '');
      // Убираем дублирование версии (если "4.24.2" -> "4.2")
      const parts = versionStr.split('.');
      if (parts.length > 2) {
        versionStr = parts.slice(0, 2).join('.');
      }
      updateState.latestVersion = versionStr;
      updateState.downloadUrl = String(info.downloadUrl || UPDATE_CONFIG.downloadUrl || '').trim();
      updateState.notes = String(info.notes || '').trim();
      updateState.available = compareVersions(APP_VERSION, versionStr) < 0;
      persistUpdateState();
      refreshVersionLabel();
      const msg = updateState.available && versionStr && versionStr !== APP_VERSION
        ? `Доступно обновление v${versionStr}`
        : 'У вас актуальная версия';
      const highlightStable = !updateState.available && msg === 'У вас актуальная версия';
      if (!silent) setFooterStatus(msg, updateState.available ? 'ok' : '', { highlight: highlightStable });
    } catch (err) {
      console.warn('[PDW] update check failed', err);
      if (!silent) setFooterStatus(`Ошибка проверки: ${err.message}`, 'warn');
    } finally {
      updateState.checking = false;
      updateUpdateButtonUi();
    }
  }

  async function fetchUpdateInfo(url) {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`${response.status}`);
    }
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await response.json();
      const version =
        data.version || data.latest || data.tag || data.release || data.ver || '';
      if (!version) throw new Error('версия не указана');
      const downloadUrl =
        data.downloadUrl || data.url || data.scriptUrl || data.href || '';
      const notes = data.notes || data.changelog || data.description || '';
      return { version: String(version), downloadUrl: downloadUrl ? String(downloadUrl) : '', notes: String(notes || '') };
    }
    const text = (await response.text()).trim();
    if (!text) throw new Error('ответ пустой');
    return { version: text };
  }


  attachNavigatorHandlers();
  setupConfigUi();
  initUpdateUi();
  navEnsureDelaySettings();
  setNavNextSku('');
  renderNavTextarea();
  updateNavButtonUi();
  updateNavToggleUi();
  setNavStatus(navigatorState.lastMsg || '');
  updateNavPill(navigatorState.running ? 'run' : 'pause');

  // Анимация лунных фаз при сканировании
  setInterval(() => {
    if (navigatorState.running) {
      updateNavButtonUi();
      updateNavCount();
    }
  }, 120); // Обновляем каждые 250мс для плавной анимации
  if (navigatorState.running && (!Array.isArray(navigatorState.delayPlan) || !navigatorState.delayPlan.length)) {
    rebuildDelayPlan();
  }

  if (navigatorState.running) {
    openPanel('nav');
    scheduleNavigatorRun(250);
  }

  // ---------- Clipboard & storage helpers ----------
  async function copyTextAdvanced(text) {
    if (text == null) return false;
    const payload = String(text);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(payload);
        return true;
      }
    } catch (err) {
      console.warn('[PDW] clipboard API failed', err);
    }
    if (typeof GM_setClipboard === 'function') {
      try {
        GM_setClipboard(payload, 'text');
        return true;
      } catch (err) {
        console.warn('[PDW] GM_setClipboard failed', err);
      }
    }
    return fallbackExecCopy(payload);
  }

  function fallbackExecCopy(text) {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      area.style.pointerEvents = 'none';
      document.body.appendChild(area);
      area.focus();
      area.select();
      const ok = document.execCommand ? document.execCommand('copy') : false;
      document.body.removeChild(area);
      return !!ok;
    } catch (err) {
      console.warn('[PDW] execCommand copy failed', err);
      return false;
    }
  }

  function updateCurrentSkuTag() {
    if (!currentSku) {
      currentSkuTag.textContent = 'Артикул не найден';
      currentSkuTag.style.color = '#8a8f99';
    } else {
      currentSkuTag.textContent = `Артикул: ${currentSku}`;
      currentSkuTag.style.color = '#c2c8ff';
    }
  }

  function updateLauncherStatus(mode) {
    const total = storeData.order.length;
    const plural = total % 10 === 1 && total % 100 !== 11 ? '' : (total % 10 >= 2 && total % 10 <= 4 && (total % 100 < 10 || total % 100 >= 20) ? 'а' : 'ов');
    if (mode === 'syncing') {
      btnDot.className = 'btn-dot dot-sync';
      btnLabel.textContent = 'Синхронизация...';
      return;
    }
    if (mode === 'error') {
      btnDot.className = 'btn-dot dot-error';
      btnLabel.textContent = 'Ошибка';
      return;
    }
    btnDot.className = 'btn-dot dot-ready';
    btnLabel.textContent = `${total} товар${plural}`;
  }

  function autoStoreEntry(columns, sku, name, host = HOST) {
    if (!sku || !columns.length) return { changed: false, message: 'нет данных' };
    const entry = getStoreEntry(sku);
    const hostKey = normalizeHostKey(host);
    const existingHostEntry = entry && entry.hostData ? entry.hostData[hostKey] : null;
    if (existingHostEntry && columnsEqual(existingHostEntry.columns, columns)) {
      return { changed: false, message: `данные ${existingHostEntry.hostLabel || hostKey} актуальны` };
    }
    upsertStoreEntry({ sku, name, host, columns });
    return {
      changed: true,
      message: existingHostEntry ? `данные ${sku} (${existingHostEntry.hostLabel || hostKey}) обновлены` : `товар ${sku} (${host}) добавлен`
    };
  }

  function syncProductData({ render = false } = {}) {
    if (isSyncing) return;
    isSyncing = true;
    updateLauncherStatus('syncing');
    requestAnimationFrame(() => {
      try {
        if (isProductContextInvalid()) {
          lastColumns = [];
          currentSku = '';
          currentName = '';
          csvBox.value = '';
          setFooterStatus('товар не найден', 'warn', { highlight: true });
          updateLauncherStatus('ready');
          if (navigatorState.awaitingParser && navigatorState.pendingSku) {
            handleSkuNotFound(navigatorState.pendingSku);
          }
          return;
        }
        const pairs = parsePairs();
        const result = buildColumns(pairs);
        const columns = result.columns;
        let sku = result.sku;
        const name = result.name;
        if (!sku && navigatorState.awaitingParser && navigatorState.pendingSku) {
          sku = navigatorState.pendingSku;
          if (!columns.some(col => col.field === 'sku')) {
            columns.unshift({
              field: 'sku',
              type: 'text',
              ruLabel: 'Артикул',
              value: sku
            });
          }
        }
        lastColumns = columns;
        currentSku = sku || '';
        currentName = name || '';
        csvBox.value = toCsvHorizontal(columns);
        const storeResult = autoStoreEntry(columns, sku, name, HOST);
        if (storeResult.changed) {
          renderStorageList();
        }
        if (sku) handleNavigatorParsedSku(sku, columns.length > 0);
        const shouldRender = render || panel.style.display === 'flex';
        if (shouldRender) {
          updateCurrentSkuTag();
          renderPairsList(columns);
          const msg = storeResult.changed
            ? storeResult.message
            : (columns.length ? `параметров: ${columns.length}` : 'ничего не найдено');
          setFooterStatus(msg, storeResult.changed ? 'ok' : '');
        }
        updateLauncherStatus('ready');
      } catch (e) {
        console.error('[PDW] parse error', e);
        setFooterStatus('ошибка парсинга', 'warn');
        updateLauncherStatus('error');
      } finally {
        isSyncing = false;
      }
    });
  }

  function formatTimestamp(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return '';
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function createStorageItem(entry) {
    const hostKeys = getEntryHostKeys(entry);
    if (!hostKeys.length) return null;
    const primaryHost = entry.hostData[hostKeys[0]] || {};
    const item = document.createElement('div');
    item.className = 'storage-item';

    const header = document.createElement('div');
    header.className = 'storage-header';

    const info = document.createElement('div');
    info.className = 'storage-info';
    const skuEl = document.createElement('span');
    skuEl.className = 'storage-sku';
    skuEl.textContent = entry.sku;
    const nameEl = document.createElement('span');
    nameEl.className = 'storage-name';
    nameEl.textContent = primaryHost.name || '—';
    info.appendChild(skuEl);
    info.appendChild(nameEl);

    const actions = document.createElement('div');
    actions.className = 'storage-actions';
    let compareBtn = null;
    let compareBox = null;
    if (hostKeys.length > 1) {
      compareBtn = document.createElement('button');
      compareBtn.className = 'btn btn-sm';
      compareBtn.textContent = 'Сравнить сайты';
      actions.appendChild(compareBtn);
    }
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn btn-icon danger';
    deleteBtn.title = 'Удалить товар';
    deleteBtn.textContent = '✕';
    deleteBtn.addEventListener('click', () => {
      deleteStoreEntry(entry.sku);
      renderStorageList();
      setFooterStatus(`товар ${entry.sku} удалён`, 'warn');
      updateLauncherStatus('ready');
    });
    actions.appendChild(deleteBtn);

    header.appendChild(info);
    header.appendChild(actions);
    item.appendChild(header);

    const meta = document.createElement('div');
    meta.className = 'storage-meta';
    const metaParts = [`сайтов: ${hostKeys.length}`];
    if (entry.lastUpdatedAt) metaParts.push(formatTimestamp(entry.lastUpdatedAt));
    meta.textContent = metaParts.join(' · ');
    item.appendChild(meta);

    const hostList = document.createElement('div');
    hostList.className = 'storage-host-list';
    hostKeys.forEach(hostKey => {
      const hostEntry = entry.hostData[hostKey];
      if (!hostEntry) return;
      const hostBlock = document.createElement('div');
      hostBlock.className = 'storage-host';
      const hostHeader = document.createElement('div');
      hostHeader.className = 'storage-host-header';
      const hostNameEl = document.createElement('span');
      hostNameEl.className = 'storage-host-name';
      hostNameEl.textContent = hostEntry.hostLabel || hostKey;
      const hostMeta = document.createElement('span');
      hostMeta.className = 'storage-host-meta';
      const hostMetaParts = [`полей: ${hostEntry.columns.length}`];
      const hostTs = formatTimestamp(hostEntry.updatedAt);
      if (hostTs) hostMetaParts.push(hostTs);
      hostMeta.textContent = hostMetaParts.join(' · ');
      const hostActions = document.createElement('div');
      hostActions.className = 'storage-host-actions';
      const hostCopyBtn = document.createElement('button');
      hostCopyBtn.className = 'btn btn-sm';
      hostCopyBtn.textContent = 'CSV';
      hostCopyBtn.addEventListener('click', async () => {
        const text = toCsvHorizontal(hostEntry.columns);
        const ok = await copyTextAdvanced(text);
        setFooterStatus(
          ok
            ? `CSV ${entry.sku} (${hostEntry.hostLabel || hostKey}) скопирован`
            : `не удалось скопировать ${entry.sku} (${hostEntry.hostLabel || hostKey})`,
          ok ? 'ok' : 'warn'
        );
      });
      hostActions.appendChild(hostCopyBtn);
      hostHeader.appendChild(hostNameEl);
      hostHeader.appendChild(hostMeta);
      hostHeader.appendChild(hostActions);
      hostBlock.appendChild(hostHeader);
      if (hostEntry.name && hostEntry.name !== (primaryHost.name || '')) {
        const hostNameLine = document.createElement('div');
        hostNameLine.className = 'storage-name';
        hostNameLine.textContent = hostEntry.name;
        hostBlock.appendChild(hostNameLine);
      }
      hostList.appendChild(hostBlock);
    });
    item.appendChild(hostList);

    if (hostKeys.length > 1) {
      compareBox = document.createElement('div');
      compareBox.className = 'storage-compare hidden';
      compareBox.appendChild(buildComparisonTable(entry, hostKeys));
      item.appendChild(compareBox);
    }

    if (compareBtn && compareBox) {
      compareBtn.addEventListener('click', () => {
        compareBox.classList.toggle('hidden');
        compareBtn.textContent = compareBox.classList.contains('hidden') ? 'Сравнить сайты' : 'Скрыть сравнение';
      });
    }

    return item;
  }

  function buildComparisonTable(entry, hostKeys) {
    const table = document.createElement('table');
    table.className = 'storage-compare-table';
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    const titleCell = document.createElement('th');
    titleCell.textContent = 'Параметр';
    headerRow.appendChild(titleCell);
    hostKeys.forEach(hostKey => {
      const hostEntry = entry.hostData[hostKey];
      const hostCell = document.createElement('th');
      hostCell.textContent = hostEntry ? (hostEntry.hostLabel || hostKey) : hostKey;
      headerRow.appendChild(hostCell);
    });
    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    const rows = [];
    const nameRow = { label: 'Название', values: {} };
    hostKeys.forEach(hostKey => {
      const hostEntry = entry.hostData[hostKey];
      nameRow.values[hostKey] = (hostEntry && hostEntry.name) || '—';
    });
    rows.push(nameRow);

    const fieldMap = new Map();
    hostKeys.forEach(hostKey => {
      const hostEntry = entry.hostData[hostKey];
      const cols = (hostEntry && hostEntry.columns) || [];
      cols.forEach((col, idx) => {
        const key = columnKey(col) || `${hostKey}:${idx}`;
        if (!fieldMap.has(key)) {
          fieldMap.set(key, {
            label: col.ruLabel || col.field || `Поле ${fieldMap.size + 1}`,
            values: {}
          });
        }
        fieldMap.get(key).values[hostKey] = col.value || '';
      });
    });

    const fieldRows = Array.from(fieldMap.values()).sort((a, b) =>
      a.label.localeCompare(b.label, 'ru', { numeric: true, sensitivity: 'base' })
    );
    rows.push(...fieldRows);

    rows.forEach(row => {
      const tr = document.createElement('tr');
      const labelCell = document.createElement('td');
      labelCell.textContent = row.label;
      tr.appendChild(labelCell);
      hostKeys.forEach(hostKey => {
        const td = document.createElement('td');
        const value = row.values[hostKey];
        td.textContent = value != null && value !== '' ? value : '—';
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    return table;
  }

  function renderStorageList() {
    storageListEl.innerHTML = '';
    const entries = storeData.order
      .map(sku => storeData.items[sku])
      .filter(entry => hasHostData(entry));
    if (!entries.length) {
      if (copyAllBtn) copyAllBtn.disabled = true;
      if (clearAllBtn) clearAllBtn.disabled = true;
      const empty = document.createElement('div');
      empty.className = 'storage-empty';
      empty.textContent = 'пока ничего не сохранено';
      storageListEl.appendChild(empty);
      return;
    }
    if (copyAllBtn) copyAllBtn.disabled = false;
    if (clearAllBtn) clearAllBtn.disabled = false;

    const CHUNK = 40;
    let index = 0;
    const sentinel = document.createElement('div');
    sentinel.className = 'storage-sentinel';
    storageListEl.appendChild(sentinel);

    const attachObserver = typeof IntersectionObserver === 'function';
    const observer = attachObserver
      ? new IntersectionObserver(list => {
          if (list.some(entry => entry.isIntersecting)) {
            observer.unobserve(sentinel);
            appendChunk();
            if (index < entries.length) observer.observe(sentinel);
          }
        }, { root: storageListEl, threshold: 1 })
      : null;

    function appendChunk() {
      const limit = Math.min(entries.length, index + CHUNK);
      for (; index < limit; index += 1) {
        const node = createStorageItem(entries[index]);
        if (node) storageListEl.insertBefore(node, sentinel);
      }
      if (index >= entries.length) {
        sentinel.textContent = `Показаны все ${entries.length}`;
        if (observer) observer.disconnect();
      } else {
        sentinel.textContent = `Показано ${index} из ${entries.length}`;
      }
    }

    appendChunk();
    if (attachObserver && index < entries.length && observer) observer.observe(sentinel);
  }

  renderStorageList();
  updateCurrentSkuTag();
  updateLauncherStatus('syncing');
  syncProductData({ render: false });

  // ---------- Markdown helpers (fixed) ----------
  function htmlToMarkdown(root) {
    if (!root) return '';
    const ctx = { listStack: [] };
    const parts = [];
    root.childNodes.forEach(node => {
      const s = markdownFromNode(node, ctx);
      parts.push(s || '');
    });
    return normalizeMarkdown(parts.join(''));
  }

  function normalizeMarkdown(text) {
    let out = (text || '')
      .replace(/\u00A0/g, ' ')
      .replace(/\r/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{4,}/g, '\n\n');
    out = out.replace(/^(\s*#{1,6}\s+)\*\*(.+?)\*\*(\s*)$/gm, '$1$2$3');
    return out.trim();
  }

  function cleanupDescriptionMarkdown(text) {
    if (!text) return '';
    const lines = String(text)
      .replace(/\t+/g, ' ')
      .split(/\r?\n/);
    const result = [];
    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        if (result.length && result[result.length - 1] !== '') result.push('');
        continue;
      }
      let nextLine = trimmed.replace(/^[✅✔☑]+\s*/u, '- ');
      if (/^-/.test(nextLine) && !/^- /.test(nextLine)) {
        nextLine = `- ${nextLine.slice(1).trimStart()}`;
      }
      result.push(nextLine);
    }
    while (result.length && result[result.length - 1] === '') result.pop();
    return result.join('\n');
  }

  function markdownFromNode(node, ctx) {
    if (!node) return '';
    if (node.nodeType === 3) return node.textContent.replace(/\u00A0/g, ' ');
    if (node.nodeType !== 1) return '';
    const tag = node.tagName.toLowerCase();
    switch (tag) {
      case 'br':
        return '\n';
      case 'p':
        return `\n\n${childrenToMarkdown(node, ctx).trim()}\n\n`;
      case 'h1':
      case 'h2':
      case 'h3':
      case 'h4':
      case 'h5':
      case 'h6': {
        const level = parseInt(tag[1], 10) || 1;
        const hashes = '#'.repeat(Math.min(6, level));
        const text = node.textContent.replace(/\u00A0/g, ' ').trim();
        return `\n\n${hashes} ${text}\n\n`;
      }
      case 'ul':
        return mdRenderList(node, ctx, 'ul');
      case 'ol':
        return mdRenderList(node, ctx, 'ol');
      case 'li':
        return mdRenderListItem(node, ctx);
      case 'table':
        return renderMarkdownTable(node, ctx);
      case 'strong':
      case 'b':
        return `**${childrenToMarkdown(node, ctx).trim()}**`;
      case 'em':
      case 'i':
        return `*${childrenToMarkdown(node, ctx).trim()}*`;
      case 'a': {
        const href = node.getAttribute('href') || '';
        const inner = childrenToMarkdown(node, ctx).trim() || href;
        return href ? `[${inner}](${href})` : inner;
      }
      case 'img': {
        const src = node.getAttribute('src');
        if (!src) return '';
        const alt = node.getAttribute('alt') || '';
        return `\n\n![${alt.trim()}](${src})\n\n`;
      }
      case 'hr':
        return '\n\n---\n\n';
      case 'pre': {
        const code = node.textContent.replace(/\u00A0/g, ' ').trim();
        return code ? `\n\n\`\`\`\n${code}\n\`\`\`\n\n` : '';
      }
      case 'code': {
        const text = node.textContent.replace(/\u00A0/g, ' ').trim();
        return text ? `\`${text}\`` : '';
      }
      default:
        return childrenToMarkdown(node, ctx);
    }
  }

  function childrenToMarkdown(node, ctx) {
    let out = '';
    node.childNodes.forEach(child => {
      const s = markdownFromNode(child, ctx);
      out += s || '';
    });
    return out;
  }

  function mdRenderList(node, ctx, type) {
    ctx.listStack.push({ type, counter: 1 });
    let out = '';
    node.childNodes.forEach(child => {
      if (child.nodeType === 1 && child.tagName.toLowerCase() === 'li') {
        out += mdRenderListItem(child, ctx);
      }
    });
    ctx.listStack.pop();
    return `\n${out}\n`;
  }

  function mdRenderListItem(node, ctx) {
    if (!ctx.listStack.length) ctx.listStack.push({ type: 'ul', counter: 1 });
    const current = ctx.listStack[ctx.listStack.length - 1];
    const indent = '  '.repeat(ctx.listStack.length - 1);
    const marker = current.type === 'ol' ? `${current.counter}. ` : '- ';
    if (current.type === 'ol') current.counter += 1;
    let content = childrenToMarkdown(node, ctx).trim();
    content = content.replace(/\n{2,}/g, '\n');
    const lines = content.split('\n');
    const formatted = [];
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      if (idx === 0) {
        formatted.push(trimmed);
      } else {
        formatted.push(`${indent}  - ${trimmed}`);
      }
    });
    content = formatted.join('\n');
    return `\n${indent}${marker}${content}`;
  }

  function renderMarkdownTable(table, ctx) {
    const rows = [];
    table.querySelectorAll('tr').forEach(tr => {
      const cells = [];
      let isHeader = false;
      tr.childNodes.forEach(node => {
        if (node.nodeType !== 1) return;
        const tag = node.tagName.toLowerCase();
        if (tag !== 'td' && tag !== 'th') return;
        const cellText = childrenToMarkdown(node, ctx)
          .trim()
          .replace(/\n{2,}/g, '\n')
          .replace(/\n/g, '<br>');
        cells.push(cellText || ' ');
        if (tag === 'th') isHeader = true;
      });
      if (cells.length) rows.push({ cells, header: isHeader });
    });
    if (!rows.length) return '';
    let headerRow;
    let dataRows;
    const headerCandidate = rows.find(r => r.header);
    if (headerCandidate) {
      headerRow = headerCandidate.cells;
      dataRows = rows.filter(r => r !== headerCandidate);
    } else {
      headerRow = rows[0].cells;
      dataRows = rows.slice(1);
    }
    if (!dataRows.length) dataRows = rows.filter(r => r !== headerCandidate);
    const normalizeRow = cells => `| ${cells.map(c => c || ' ').join(' | ')} |`;
    let md = '\n\n';
    md += `${normalizeRow(headerRow)}\n`;
    md += `| ${headerRow.map(() => '---').join(' | ')} |\n`;
    dataRows.forEach(r => {
      md += `${normalizeRow(r.cells)}\n`;
    });
    md += '\n';
    return md;
  }

  function extractDescriptionMarkdown() {
    for (const selector of DESCRIPTION_SELECTORS) {
      const el = document.querySelector(selector);
      if (el && el.textContent && el.textContent.trim()) {
        const md = htmlToMarkdown(el);
        if (md) return md;
      }
    }
    return '';
  }

  // ---------- Парсинг ----------
  function cleanText(node) {
    return (node ? node.textContent : '')
      .replace(/\u00A0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function findTables() {
    const a = Array.from(document.querySelectorAll('.char-wrapp .props_table'));
    const b = Array.from(document.querySelectorAll('table.props_table')).filter(t => !a.includes(t));
    return [...a, ...b];
  }

  function parsePairsSavol() {
    const tables = findTables();
    const out = [];
    const seen = new Set();
    for (const tbl of tables) {
      const rows = tbl.querySelectorAll('tr');
      for (const tr of rows) {
        const nameEl = tr.querySelector('.char_name, td.char_name, td:nth-child(1), th:nth-child(1)');
        const valEl = tr.querySelector('.char_value, td.char_value, td:nth-child(2)');
        const ruName = cleanText(nameEl);
        const value = cleanText(valEl);
        if (!ruName || !value) continue;
        const key = ruName + '||' + value;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ ruName, value });
      }
    }
    return out;
  }

  function parsePairsFmark() {
    const items = Array.from(document.querySelectorAll('.properties-group__item'));
    const out = [];
    const seen = new Set();
    for (const item of items) {
      const nameEl = item.querySelector('.properties-group__name');
      const valueEl = item.querySelector('.properties-group__value');
      const ruName = cleanText(nameEl);
      const value = cleanText(valueEl);
      if (!ruName || !value) continue;
      const key = ruName + '||' + value;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ ruName, value });
    }
    return out;
  }

  function parsePairs() {
    if (IS_FMARK) return parsePairsFmark();
    return parsePairsSavol();
  }

  function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function extractSku() {
    const sources = [];
    if (IS_FMARK) {
      sources.push(() => document.querySelector('.product-info-headnote__article .article__value'));
    }
    sources.push(
      () => document.querySelector('.article.font_upper span span'),
      () => document.querySelector('.article.font_upper span:last-child'),
      () => document.querySelector('.article.font_upper'),
      () => document.querySelector('.product-info-headnote__article .article__value')
    );
    for (const getNode of sources) {
      const node = typeof getNode === 'function' ? getNode() : null;
      if (!node) continue;
      const raw = cleanText(node);
      if (raw) {
        return raw.replace(/^((Арт(икул)?)[.:]?)\s*/i, '').trim();
      }
    }
    return '';
  }

  function extractProductName(sku) {
    const titleEl = document.querySelector('#pagetitle') || document.querySelector('.topic__heading h1');
    if (!titleEl) return '';
    let title = cleanText(titleEl);
    if (!title) return '';
    if (sku) {
      const skuRe = new RegExp(escapeRegExp(sku), 'ig');
      title = title.replace(skuRe, '');
    }
    if (BRAND_WORDS.length) {
      const brandRe = new RegExp(`\\b(${BRAND_WORDS.map(escapeRegExp).join('|')})\\b`, 'ig');
      title = title.replace(brandRe, '');
    }
    title = title.replace(/\s+/g, ' ').trim();
    return title;
  }

  // ---------- Нормализация ----------
  function normalizeBool(v) {
    const s = String(v).trim().toLowerCase();
    if (['да', 'есть', 'true', 'вкл', 'on', 'yes', 'y', '1'].includes(s)) return 'TRUE';
    if (['нет', 'нету', 'false', 'выкл', 'off', 'no', 'n', '0'].includes(s)) return 'FALSE';
    return v;
  }

  function normalizeNumber(v) {
    let s = String(v).trim().replace(/\u00A0/g, ' ');
    s = s.replace(/,/g, '.').replace(/\s+/g, '');
    if (/^\d+\/\d+$/.test(s)) return s;
    s = s.replace(/[^0-9.\-]/g, '');
    return s;
  }

  function extractRangeParts(raw) {
    if (raw == null) return null;
    const text = String(raw).replace(/\u00A0/g, ' ').trim();
    if (!text) return null;
    const normalized = text.replace(/,/g, '.');
    const match = normalized.match(/^(-?\d+(?:\.\d+)?)[\s\-–—]+(-?\d+(?:\.\d+)?)(?:\s*[^\d]*)?$/);
    if (!match) return null;
    let min = normalizeNumber(match[1]);
    let max = normalizeNumber(match[2]);
    if (!min || !max) return null;
    if (parseFloat(min) > parseFloat(max)) {
      const tmp = min;
      min = max;
      max = tmp;
    }
    return { min, max };
  }

  function normalizeTextValue(value) {
    const raw = String(value ?? '').trim();
    if (!raw) return '';
    const tokens = raw.split(/(\s+)/);
    let seenWord = false;
    return tokens.map(token => {
      if (/^\s+$/.test(token)) return token;
      if (/[A-ZА-ЯЁ]{2,}/.test(token) && token === token.toUpperCase()) return token;
      const lower = token.toLowerCase();
      if (!seenWord) {
        seenWord = true;
        return lower.charAt(0).toUpperCase() + lower.slice(1);
      }
      return lower;
    }).join('');
  }

  function formatPackageContentsList(value) {
    const raw = String(value ?? '').trim();
    if (!raw) return '';
    const regex = /\d+[\.)]\s*([\s\S]*?)(?=\s*\d+[\.)]|$)/g;
    let match;
    const items = [];
    while ((match = regex.exec(raw))) {
      const text = match[1]?.trim();
      if (!text) continue;
      const cleaned = normalizeTextValue(text.replace(/^[\-–—]+/, '').trim());
      if (cleaned) items.push(cleaned);
    }
    if (!items.length) return raw;
    return items.map(item => `- ${item}`).join('\n');
  }

  function normalizeByType(v, type) {
    if (!type) return v;
    if (type === 'bool') return normalizeBool(v);
    if (type === 'int2' || type === 'float4' || type === 'numeric') return normalizeNumber(v);
    if (type === 'text') return normalizeTextValue(v);
    return v;
  }

  // ---------- Построение и рендер ----------
  function buildColumns(pairs) {
    const cols = [];
    const seenFields = new Set();
    let skuValue = '';
    let nameValue = '';

    function addColumn(column) {
      if (!column) return;
      if (column.field) {
        if (seenFields.has(column.field)) return;
        seenFields.add(column.field);
      }
      if (column.field === 'sku' && !skuValue) skuValue = column.value || '';
      if (column.field === 'name' && !nameValue) nameValue = column.value || '';
      cols.push(column);
    }

    const sku = extractSku();
    if (sku) {
      addColumn({ field: 'sku', type: 'text', ruLabel: 'Артикул', value: sku });
    }

    const name = extractProductName(sku);
    if (name) {
      addColumn({ field: 'name', type: 'text', ruLabel: 'Название', value: name });
    }

    const description = cleanupDescriptionMarkdown(extractDescriptionMarkdown());
    if (description) {
      addColumn({ field: 'description_ru', type: 'text', ruLabel: 'Описание', value: description });
    }

    for (const p of pairs) {
      const normalizedRu = normKey(p.ruName);
      if (RESERVED_RU_LABELS.has(normalizedRu)) continue;
      const m = DICT.get(normalizedRu) || { field: '', type: '' };
      const fieldName = m.field || '';
      const fieldType = m.type || '';
      const rangeTarget = RANGE_FIELD_MAP[fieldName] || '';
      if (rangeTarget) {
        const rangeParts = extractRangeParts(p.value);
        if (rangeParts) {
          const minValue = normalizeByType(rangeParts.min, fieldType);
          const maxValue = normalizeByType(rangeParts.max, fieldType);
          addColumn({
            field: fieldName,
            type: fieldType,
            ruLabel: p.ruName,
            value: minValue
          });
          addColumn({
            field: rangeTarget,
            type: fieldType,
            ruLabel: `${p.ruName} (макс)`,
            value: maxValue
          });
          continue;
        }
      }
      let normalizedValue = normalizeByType(p.value, fieldType);
      if (fieldName === 'package_contents') {
        normalizedValue = formatPackageContentsList(normalizedValue);
      }
      addColumn({
        field: fieldName,
        type: fieldType,
        ruLabel: p.ruName,
        value: normalizedValue
      });
    }

    return { columns: cols, sku: skuValue, name: nameValue };
  }

  function escapeCsvValue(value, delimiter = TSV_DELIM) {
    const normalized = String(value ?? '').replace(/\r/g, '');
    const needsQuotes = normalized.includes('"') || normalized.includes(delimiter) || normalized.includes('\n');
    if (!needsQuotes) return normalized;
    return `"${normalized.replace(/"/g, '""')}"`;
  }

  function columnKey(column) {
    if (!column) return '';
    if (column.field) return `field:${column.field}`;
    if (column.ruLabel) return `ru:${normKey(column.ruLabel)}`;
    if (column.type) return `type:${column.type}`;
    if (column.value) return `value:${String(column.value)}`;
    return '';
  }

  function toCsvHorizontal(columns) {
    const cols = Array.isArray(columns) ? columns : [];
    const d = TSV_DELIM;
    const rows = [
      cols.map(c => c.field),
      cols.map(c => c.type),
      cols.map(c => c.ruLabel),
      cols.map(c => c.value)
    ];
    return rows.map(r => r.map(v => escapeCsvValue(v, d)).join(d)).join('\n');
  }

  function getPreferredSkuOrder(orderLines = []) {
    const preferredOrder = [];
    const seen = new Set();
    if (Array.isArray(orderLines)) {
      for (const item of orderLines) {
        const sku = typeof item === 'string' ? item : (item && item.sku);
        if (!sku || seen.has(sku) || !storeData.items[sku]) continue;
        seen.add(sku);
        preferredOrder.push(sku);
      }
    }
    for (const sku of storeData.order) {
      if (!sku || seen.has(sku) || !storeData.items[sku]) continue;
      seen.add(sku);
      preferredOrder.push(sku);
    }
    return preferredOrder;
  }

  function buildStoreCsv(orderLines = []) {
    const preferredOrder = getPreferredSkuOrder(orderLines);
    const hostRows = [];
    for (const sku of preferredOrder) {
      const entry = storeData.items[sku];
      if (!entry) continue;
      const hostKeys = getEntryHostKeys(entry);
      hostKeys.forEach(hostKey => {
        const hostEntry = entry.hostData[hostKey];
        if (!hostEntry) return;
        hostRows.push({ sku, hostKey, hostEntry });
      });
    }
    if (!hostRows.length) return '';

    const d = TSV_DELIM;
    const keyIndex = new Map();
    const headers = [];

    function ensureKey(key, label) {
      if (!key || keyIndex.has(key)) return;
      keyIndex.set(key, headers.length);
      headers.push(label);
    }

    ensureKey('field:sku', 'sku');
    ensureKey('meta:host', 'host');
    ensureKey('field:name', 'name');
    for (const row of hostRows) {
      const cols = row.hostEntry.columns || [];
      for (const col of cols) {
        const key = columnKey(col);
        if (!key) continue;
        const label = col.field || col.ruLabel || key;
        ensureKey(key, label);
      }
    }

    const csvRows = [];
    csvRows.push(headers.map(label => escapeCsvValue(label, d)));
    for (const rowData of hostRows) {
      const row = new Array(headers.length).fill('');
      const skuIdx = keyIndex.get('field:sku');
      if (skuIdx !== undefined) row[skuIdx] = rowData.sku || '';
      const hostIdx = keyIndex.get('meta:host');
      if (hostIdx !== undefined) row[hostIdx] = rowData.hostEntry.hostLabel || rowData.hostKey;
      const nameIdx = keyIndex.get('field:name');
      if (nameIdx !== undefined) row[nameIdx] = rowData.hostEntry.name || '';
      const cols = rowData.hostEntry.columns || [];
      for (const col of cols) {
        const key = columnKey(col);
        const idx = key ? keyIndex.get(key) : undefined;
        if (idx === undefined) continue;
        row[idx] = col.value ?? '';
      }
      csvRows.push(row.map(value => escapeCsvValue(value, d)));
    }
    return csvRows.map(r => r.join(d)).join('\n');
  }

  function renderPairsList(columns) {
    listBox.innerHTML = '';
    if (!columns.length) {
      const empty = document.createElement('div');
      empty.className = 'pairs-empty';
      empty.textContent = 'данные не найдены';
      listBox.appendChild(empty);
      return;
    }
    for (const col of columns) {
      const item = document.createElement('div');
      item.className = 'pair';
      const line = document.createElement('div');
      line.className = 'pair-line';
      const label = document.createElement('span');
      const isMissing = !col.field || !col.type;
      label.className = `pair-label${isMissing ? ' pair-label-missing' : ''}`;
      label.textContent = `${col.ruLabel || col.field || 'Параметр'}:`;
      const fieldValue = col.value ?? '';
      const isMultiline = /\n/.test(fieldValue);
      const value = document.createElement(isMultiline ? 'div' : 'span');
      value.className = `pair-value${isMultiline ? ' multiline' : ''}`;
      value.textContent = isMultiline ? fieldValue : ` ${fieldValue}`;
      line.appendChild(label);
      line.appendChild(value);
      item.appendChild(line);
      const metaParts = [];
      if (col.field) metaParts.push(`field: ${col.field}`);
      if (col.type) metaParts.push(`type: ${col.type}`);
      if (metaParts.length) {
        const meta = document.createElement('div');
        meta.className = 'pair-meta';
        meta.textContent = metaParts.join(' · ');
        item.appendChild(meta);
      }
      listBox.appendChild(item);
    }
  }

})();
