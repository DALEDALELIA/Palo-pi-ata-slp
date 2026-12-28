import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, collection, onSnapshot, setDoc, addDoc, updateDoc, increment } from 'firebase/firestore';
import {
  Sparkles,
  ShoppingCart,
  Package,
  AlertTriangle,
  CheckCircle2,
  Upload,
  Plus,
  Minus,
  Trash2,
  Move,
  ZoomIn,
  Copy,
  Check,
  MessageCircle,
  Store,
  Truck,
  Calendar,
  Lock,
  Shield,
  LogOut,
  RefreshCw,
  MapPin,
  DollarSign,
  Eye,
  Video,
} from 'lucide-react';

// --- CONFIGURACIÓN DE FIREBASE (DALE DALE LIA) ---
const firebaseConfig = {
  apiKey: "AIzaSyAYgrPrWq5h3uYd5jWsMurEoVFbJ1H4xwY",
  authDomain: "dale-dale-lia.firebaseapp.com",
  projectId: "dale-dale-lia",
  storageBucket: "dale-dale-lia.firebasestorage.app",
  messagingSenderId: "246304022338",
  appId: "1:246304022338:web:674383c84170005d91b2db"
};

const isFirebaseConfigured = Boolean(firebaseConfig && firebaseConfig.apiKey);
let app = null;
let auth = null;
let db = null;

if (isFirebaseConfigured) {
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  } catch (e) {
    console.warn('Error inicializando Firebase, usando modo local.', e);
  }
}

const appId = typeof __app_id !== 'undefined' ? __app_id : 'dale-dale-lia';

const STORAGE_KEYS = {
  inventory: `palos_pinata_inv_${appId}`,
  schedule: `palos_pinata_sched_${appId}`,
  pin: `palos_pinata_pin_${appId}`,
  prices: `palos_pinata_prices_${appId}`,
  orders: `palos_pinata_orders_${appId}`,
  productImages: `palos_pinata_images_${appId}`,
  productImages2: `palos_pinata_images2_${appId}`,
  customSampleImage: `palos_pinata_custom_sample_${appId}`,
  visibleCustomVideos: `palos_pinata_visible_custom_videos_${appId}`,
  visitCount: `palos_pinata_visits_${appId}`,
};

const readLocal = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const writeLocal = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('No se pudo guardar en localStorage:', e);
  }
};

// Comprime una imagen a base64 ligero para poder guardarla en Firestore sin exceder el límite de 1MB
const compressImage = (dataUrl, maxWidth = 520, quality = 0.72) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });

// --- CONSTANTES Y DATOS INICIALES ---
const WHATSAPP_NUMBER = '524443071580';
const DEFAULT_ADMIN_PIN = '1234';
const AMAZON_URL = 'https://a.co/d/0c08oxBu';

const DEFAULT_PRICES = {
  stock: 150,
  custom: 200,
  deliveryLocal: 100,
  deliveryNational: 180,
};

const DAYS_OF_WEEK = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MORNING_SLOTS = ['09:00', '10:00', '11:00', '12:00', '13:00'];
const AFTERNOON_SLOTS = ['17:00', '18:00', '19:00'];
const ALL_SLOTS = [...MORNING_SLOTS, ...AFTERNOON_SLOTS];

const SLP_STORES = [
  'Plaza Sendero',
  'Plaza Citadella',
  'Plaza El Dorado',
  'Plaza San Luis',
  'Soriana El Paseo',
  'H-E-B Carretera 57',
  'Walmart Salvador Nava',
  'Otra plaza cercana',
];

const STOCK_MODELS = [
  {
    id: 'rosa-fiusha',
    name: 'Rosa y Fiusha',
    description: 'Franjas alternadas rosa claro y fiusha con brillantina y flecos rosa/plata',
    tinselColors: ['#ec4899', '#e5e7eb', '#be185d', '#f472b6'],
    stripes: ['#e8a0b8', '#9e0046', '#e8a0b8', '#9e0046', '#e8a0b8', '#9e0046'],
    defaultStock: 5,
  },
  {
    id: 'azul-turquesa',
    name: 'Azul Rey y Turquesa',
    description: 'Franjas alternadas turquesa y azul rey con brillantina y flecos azul/plata',
    tinselColors: ['#1d4ed8', '#e5e7eb', '#06b6d4', '#3b82f6'],
    stripes: ['#0891b2', '#1e3a8a', '#0891b2', '#1e3a8a', '#0891b2', '#1e3a8a'],
    defaultStock: 5,
  },
  {
    id: 'morado-lila',
    name: 'Morado y Lila',
    description: 'Franjas alternadas morado y lila con brillantina y flecos plata',
    tinselColors: ['#e5e7eb', '#a855f7', '#d1d5db', '#c084fc'],
    stripes: ['#6b21a8', '#c4b5fd', '#6b21a8', '#c4b5fd', '#6b21a8', '#c4b5fd'],
    defaultStock: 5,
  },
  {
    id: 'arcoiris',
    name: 'Arcoíris / Multicolor',
    description: 'Naranja, verde, amarillo, fiusha y azul cielo con flecos plata',
    tinselColors: ['#e5e7eb', '#9ca3af', '#f3f4f6', '#d1d5db'],
    stripes: ['#ea580c', '#16a34a', '#eab308', '#db2777', '#60a5fa'],
    defaultStock: 5,
  },
  {
    id: 'rojo-plata',
    name: 'Rojo y Plata',
    description: 'Franjas alternadas rojo y plata con brillantina y flecos rojo/plata',
    tinselColors: ['#b91c1c', '#e5e7eb', '#dc2626', '#d1d5db'],
    stripes: ['#8b0000', '#d1d5db', '#8b0000', '#d1d5db', '#8b0000', '#d1d5db'],
    defaultStock: 5,
  },
];

const CUSTOM_PREVIEW_STYLE = {
  top: '#1e3a8a',
  bottom: '#0891b2',
  tinsel: ['#1d4ed8', '#e5e7eb', '#06b6d4', '#60a5fa'],
};

// Base de tus videos subidos directamente a GitHub
const GITHUB_VIDEO_BASE = 'https://raw.githubusercontent.com/DALEDALELIA/Palo-pi-ata-slp/main/';

const STOCK_VIDEOS = {
  'rosa-fiusha': `${GITHUB_VIDEO_BASE}Rosa.MP4`,
  'azul-turquesa': `${GITHUB_VIDEO_BASE}Azul.MP4`,
  'arcoiris': `${GITHUB_VIDEO_BASE}Multicolor.MP4`,
  'rojo-plata': `${GITHUB_VIDEO_BASE}Navide%C3%B1o.MP4`,
};

const CUSTOM_VIDEOS = [
  { id: 'mario', label: 'Mario', url: `${GITHUB_VIDEO_BASE}Mario.MP4` },
  { id: 'bluey', label: 'Bluey', url: `${GITHUB_VIDEO_BASE}Bluey.MP4` },
  { id: 'guerreras', label: 'Guerreras', url: `${GITHUB_VIDEO_BASE}Guerreras.MP4` },
];

const buildDefaultSchedule = () => {
  const days = {};
  DAYS_OF_WEEK.forEach((day) => {
    const slots = {};
    ALL_SLOTS.forEach((slot) => {
      slots[slot] = true;
    });
    days[day] = { enabled: true, slots };
  });
  return { days, updatedAt: new Date().toISOString() };
};

const formatHourLabel = (slot) => {
  if (!slot) return '';
  const [hStr, mStr] = slot.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr || '00'} ${period}`;
};

const toIsoDateLocal = (dt) => {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getDayNameFromIsoDate = (isoDate) => {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  return dayNames[dt.getDay()] || '';
};

const formatDateEs = (isoDate) => {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

const getFirstAvailableDateIso = (scheduleObj, bookedSlotsMap = {}) => {
  const now = new Date();
  const todayIso = toIsoDateLocal(now);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  for (let offset = 0; offset < 45; offset++) {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const iso = toIsoDateLocal(dt);
    const dayName = getDayNameFromIsoDate(iso);
    const dayCfg = scheduleObj?.days?.[dayName];
    if (!dayCfg || !dayCfg.enabled) continue;

    const hasOpenSlot = ALL_SLOTS.some((slot) => {
      if (!dayCfg.slots?.[slot]) return false;
      if (iso === todayIso) {
        const [hh, mm] = slot.split(':').map(Number);
        if (hh * 60 + (mm || 0) <= currentMinutes) return false;
      }
      const bookedSet = bookedSlotsMap[iso];
      if (bookedSet && bookedSet.has(slot)) return false;
      return true;
    });

    if (hasOpenSlot) return iso;
  }
  return todayIso;
};

// --- COMPONENTE VISUAL: FLECOS METÁLICOS ---
const TinselTop = ({ colors }) => (
  <div className="relative h-14 w-12 flex items-end justify-center overflow-visible pointer-events-none select-none">
    {Array.from({ length: 18 }).map((_, i) => {
      const angle = -36 + i * 4.2;
      const height = 34 + ((i * 13) % 24);
      const color = colors[i % colors.length];
      return (
        <div
          key={i}
          className="absolute bottom-0 w-[2.5px] rounded-t-full opacity-95 shadow-sm"
          style={{
            height: `${height}px`,
            backgroundColor: color,
            transform: `rotate(${angle}deg)`,
            transformOrigin: 'bottom center',
            left: `calc(50% + ${(i - 9) * 1.1}px)`,
          }}
        />
      );
    })}
  </div>
);

// --- COMPONENTE VISUAL: PALO EN EXISTENCIA (ILUSTRACIÓN CSS REALISTA) ---
const StockStickPreview = ({ model, compact = false }) => {
  const stickHeight = compact ? 'h-48' : 'h-64';
  const stickWidth = compact ? 'w-5' : 'w-6';
  return (
    <div className="flex flex-col items-center justify-center py-2">
      <TinselTop colors={model.tinselColors} />
      <div
        className={`relative ${stickWidth} ${stickHeight} rounded-sm overflow-hidden shadow-md flex flex-col border border-black/10`}
      >
        <div className="flex-1 flex flex-col w-full">
          {model.stripes.map((color, idx) => (
            <div
              key={idx}
              className="flex-1 w-full relative"
              style={{
                backgroundColor: color,
                backgroundImage:
                  model.id !== 'arcoiris'
                    ? 'radial-gradient(rgba(255,255,255,0.45) 1px, transparent 1px), radial-gradient(rgba(255,255,255,0.3) 1px, transparent 1px)'
                    : 'none',
                backgroundSize: '6px 6px',
                backgroundPosition: '0 0, 3px 3px',
              }}
            />
          ))}
        </div>
        <div className="h-12 w-full bg-neutral-900 border-t border-black/30" />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(0,0,0,0.38) 0%, rgba(255,255,255,0.28) 28%, rgba(255,255,255,0.08) 52%, rgba(0,0,0,0.42) 100%)',
          }}
        />
      </div>
      <div className="w-4 h-7 border-2 border-neutral-300 rounded-b-full -mt-1 bg-transparent" />
    </div>
  );
};

// --- COMPONENTE PRINCIPAL ---
export default function App() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('catalogo');

  const [inventory, setInventory] = useState(() =>
    STOCK_MODELS.reduce((acc, m) => {
      acc[m.id] = m.defaultStock;
      return acc;
    }, {})
  );
  const [prices, setPrices] = useState(DEFAULT_PRICES);
  const [priceDraft, setPriceDraft] = useState(DEFAULT_PRICES);
  const [productImages, setProductImages] = useState({});
  const [productImages2, setProductImages2] = useState({});
  const [customSampleImage, setCustomSampleImage] = useState(null);
  const [visibleCustomVideos, setVisibleCustomVideos] = useState([]);
  const [visitCount, setVisitCount] = useState(0);
  const [schedule, setSchedule] = useState(buildDefaultSchedule);
  const [adminPin, setAdminPin] = useState(DEFAULT_ADMIN_PIN);
  const [orders, setOrders] = useState([]);
  const [dbError, setDbError] = useState(null);
  const [isLoadingData, setIsLoadingData] = useState(true);

  const [customImage, setCustomImage] = useState(null);
  const [customImageName, setCustomImageName] = useState('');
  const [customZoom, setCustomZoom] = useState(1.2);
  const [customOffsetX, setCustomOffsetX] = useState(0);
  const [customOffsetY, setCustomOffsetY] = useState(0);
  const [customNote, setCustomNote] = useState('');
  const fileInputRef = useRef(null);

  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryType, setDeliveryType] = useState('tienda');
  const [selectedStore, setSelectedStore] = useState(SLP_STORES[0]);
  const [customStoreText, setCustomStoreText] = useState('');
  const [addressText, setAddressText] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => toIsoDateLocal(new Date()));
  const [selectedDay, setSelectedDay] = useState('Lunes');
  const [selectedSlot, setSelectedSlot] = useState('');
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const [toast, setToast] = useState(null);
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmCancelOrder, setConfirmCancelOrder] = useState(null);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [lightboxVideo, setLightboxVideo] = useState(null);
  const [selectedCustomVideoId, setSelectedCustomVideoId] = useState(CUSTOM_VIDEOS[0].id);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, 3000);
  };

  useEffect(() => {
    if (!auth) {
      setUser({ uid: 'local-user' });
      return;
    }
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        if (err?.code === 'auth/configuration-not-found') {
          console.warn(
            'Firebase Authentication aún no está habilitado en la consola. Usando modo local temporalmente.'
          );
        } else {
          console.error('Error de autenticación:', err);
        }
        setUser({ uid: 'local-user' });
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;

    const hasCountedSession = sessionStorage.getItem(`visited_${appId}`);

    if (!db || user.uid === 'local-user') {
      const defaultInv = STOCK_MODELS.reduce((acc, m) => {
        acc[m.id] = m.defaultStock;
        return acc;
      }, {});
      const localPrices = { ...DEFAULT_PRICES, ...readLocal(STORAGE_KEYS.prices, DEFAULT_PRICES) };
      setInventory(readLocal(STORAGE_KEYS.inventory, defaultInv));
      setPrices(localPrices);
      setPriceDraft(localPrices);
      setProductImages(readLocal(STORAGE_KEYS.productImages, {}));
      setProductImages2(readLocal(STORAGE_KEYS.productImages2, {}));
      setCustomSampleImage(readLocal(STORAGE_KEYS.customSampleImage, null));
      setVisibleCustomVideos(readLocal(STORAGE_KEYS.visibleCustomVideos, []));
      setSchedule(readLocal(STORAGE_KEYS.schedule, buildDefaultSchedule()));
      setAdminPin(readLocal(STORAGE_KEYS.pin, DEFAULT_ADMIN_PIN));
      setOrders(readLocal(STORAGE_KEYS.orders, []));
      let currentVisits = Number(readLocal(STORAGE_KEYS.visitCount, 0));
      if (!hasCountedSession) {
        currentVisits += 1;
        writeLocal(STORAGE_KEYS.visitCount, currentVisits);
        sessionStorage.setItem(`visited_${appId}`, '1');
      }
      setVisitCount(currentVisits);
      setIsLoadingData(false);
      return;
    }

    const inventoryRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'inventory');
    const scheduleRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'schedule');
    const settingsRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'settings');
    const imagesRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'images');
    const statsRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'stats');
    const ordersColRef = collection(db, 'artifacts', appId, 'public', 'data', 'orders');

    if (!hasCountedSession) {
      setDoc(statsRef, { visits: increment(1) }, { merge: true }).catch((e) =>
        console.warn('No se pudo sumar visita:', e)
      );
      sessionStorage.setItem(`visited_${appId}`, '1');
    }

    const unsubStats = onSnapshot(
      statsRef,
      (snap) => {
        if (snap.exists()) {
          setVisitCount(Number(snap.data().visits || 0));
        }
      },
      (err) => console.error('Error estadísticas:', err)
    );

    const unsubInv = onSnapshot(
      inventoryRef,
      (snap) => {
        if (snap.exists()) {
          setInventory(snap.data());
        } else {
          const initial = STOCK_MODELS.reduce((acc, m) => {
            acc[m.id] = m.defaultStock;
            return acc;
          }, {});
          setDoc(inventoryRef, initial).catch((e) => console.error(e));
          setInventory(initial);
        }
        setIsLoadingData(false);
      },
      (err) => {
        console.error('Error inventario:', err);
        setDbError('Error al cargar el inventario en tiempo real.');
        setIsLoadingData(false);
      }
    );

    const unsubSched = onSnapshot(
      scheduleRef,
      (snap) => {
        if (snap.exists()) {
          setSchedule(snap.data());
        } else {
          const initial = buildDefaultSchedule();
          setDoc(scheduleRef, initial).catch((e) => console.error(e));
          setSchedule(initial);
        }
      },
      (err) => console.error('Error calendario:', err)
    );

    const unsubSettings = onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data.adminPin) setAdminPin(data.adminPin);
          if (data.prices) {
            const merged = { ...DEFAULT_PRICES, ...data.prices };
            setPrices(merged);
            setPriceDraft(merged);
          }
          if (Array.isArray(data.visibleCustomVideos)) {
            setVisibleCustomVideos(data.visibleCustomVideos);
          }
        } else {
          setDoc(settingsRef, { adminPin: DEFAULT_ADMIN_PIN, prices: DEFAULT_PRICES }).catch((e) =>
            console.error(e)
          );
        }
      },
      (err) => console.error('Error configuración:', err)
    );

    const unsubImages = onSnapshot(
      imagesRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data.productImages) setProductImages(data.productImages);
          if (data.productImages2) setProductImages2(data.productImages2);
          if (data.customSampleImage !== undefined) {
            setCustomSampleImage(data.customSampleImage);
          }
        }
      },
      (err) => console.error('Error imágenes:', err)
    );

    const unsubOrders = onSnapshot(
      ordersColRef,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setOrders(list);
      },
      (err) => console.error('Error pedidos:', err)
    );

    return () => {
      unsubStats();
      unsubInv();
      unsubSched();
      unsubSettings();
      unsubImages();
      unsubOrders();
    };
  }, [user]);

  const totalItemsCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );

  const hasCustomInCart = useMemo(
    () => cart.some((item) => item.type === 'custom'),
    [cart]
  );

  const stockItemsCount = useMemo(
    () =>
      cart
        .filter((item) => item.type === 'stock')
        .reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const isFreeShippingWholesale = deliveryType === 'republica' && stockItemsCount >= 5;

  const deliveryFee = useMemo(() => {
    if (cart.length === 0) return 0;
    if (deliveryType === 'domicilio') return Number(prices.deliveryLocal);
    if (deliveryType === 'republica') return stockItemsCount >= 5 ? 0 : Number(prices.deliveryNational);
    return 0;
  }, [cart.length, deliveryType, stockItemsCount, prices.deliveryLocal, prices.deliveryNational]);

  const grandTotal = subtotal + deliveryFee;

  // Mapa de horarios ya apartados por pedidos activos (fecha -> Set(slots))
  const bookedSlotsByDate = useMemo(() => {
    const map = {};
    orders.forEach((order) => {
      if (order.status === 'cancelado') return;
      if (!order.deliveryDate || !order.slot) return;
      if (!map[order.deliveryDate]) map[order.deliveryDate] = new Set();
      map[order.deliveryDate].add(order.slot);
    });
    return map;
  }, [orders]);

  const todayIso = toIsoDateLocal(new Date());
  const maxDateIso = useMemo(() => {
    const now = new Date();
    const maxDt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 45);
    return toIsoDateLocal(maxDt);
  }, []);

  const availableDays = useMemo(() => {
    return DAYS_OF_WEEK.filter((day) => {
      const dayConfig = schedule?.days?.[day];
      if (!dayConfig || !dayConfig.enabled) return false;
      return ALL_SLOTS.some((slot) => dayConfig.slots?.[slot]);
    });
  }, [schedule]);

  useEffect(() => {
    if (!selectedDate) {
      setSelectedDate(getFirstAvailableDateIso(schedule, bookedSlotsByDate));
      return;
    }
    const dayName = getDayNameFromIsoDate(selectedDate);
    if (dayName) {
      setSelectedDay(dayName);
    }
  }, [selectedDate, schedule, bookedSlotsByDate]);

  const handleDateChange = (nextIso) => {
    if (!nextIso) return;
    if (nextIso < todayIso) {
      showToast('No puedes seleccionar fechas anteriores a hoy.', 'error');
      return;
    }
    const dayName = getDayNameFromIsoDate(nextIso);
    if (dayName === 'Domingo' || !schedule?.days?.[dayName]?.enabled) {
      showToast('Ese día no tiene entregas disponibles. Elige otro día.', 'error');
      return;
    }
    setSelectedDate(nextIso);
    setSelectedDay(dayName);
    setSelectedSlot('');
  };

  const activeDaySlots = useMemo(() => {
    const dayName = getDayNameFromIsoDate(selectedDate) || selectedDay;
    const dayConfig = schedule?.days?.[dayName];
    if (!dayConfig || !dayConfig.enabled) return { morning: [], afternoon: [] };

    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const bookedSet = bookedSlotsByDate[selectedDate] || new Set();

    const isSlotSelectable = (slot) => {
      if (!dayConfig.slots?.[slot]) return false;
      if (bookedSet.has(slot)) return false;
      if (selectedDate === todayIso) {
        const [hh, mm] = slot.split(':').map(Number);
        if (hh * 60 + (mm || 0) <= currentMinutes) return false;
      }
      return true;
    };

    return {
      morning: MORNING_SLOTS.filter(isSlotSelectable),
      afternoon: AFTERNOON_SLOTS.filter(isSlotSelectable),
    };
  }, [schedule, selectedDate, selectedDay, bookedSlotsByDate, todayIso]);

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) {
      showToast('Selecciona una imagen válida.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      setCustomImage(event.target.result);
      setCustomImageName(file.name);
      setCustomZoom(1.2);
      setCustomOffsetX(0);
      setCustomOffsetY(0);
    };
    reader.readAsDataURL(file);
  };

  const handleClearCustomImage = () => {
    setCustomImage(null);
    setCustomImageName('');
    setCustomZoom(1.2);
    setCustomOffsetX(0);
    setCustomOffsetY(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    showToast('Imagen eliminada del diseño.');
  };

  const addStockItemToCart = (model) => {
    const available = Number(inventory[model.id] ?? 0);
    if (available <= 0) {
      showToast('Este modelo está agotado.', 'error');
      return;
    }
    const existing = cart.find((item) => item.cartId === `stock-${model.id}`);
    if (existing) {
      if (existing.quantity + 1 > available) {
        showToast(`Solo quedan ${available} piezas disponibles.`, 'error');
        return;
      }
      setCart((prev) =>
        prev.map((item) =>
          item.cartId === `stock-${model.id}`
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      );
    } else {
      setCart((prev) => [
        ...prev,
        {
          cartId: `stock-${model.id}`,
          type: 'stock',
          modelId: model.id,
          name: `Palo en Existencia - ${model.name}`,
          price: Number(prices.stock),
          quantity: 1,
        },
      ]);
    }
    showToast(`${model.name} agregado al carrito.`);
  };

  const addCustomItemToCart = async () => {
    let savedImageData = null;
    if (customImage) {
      savedImageData = await compressImage(customImage, 600, 0.72);
    }
    const newItem = {
      cartId: `custom-${Date.now()}`,
      type: 'custom',
      name: 'Palo Personalizado (Diseño 11 x 45 cm)',
      imageName: customImageName || 'Pendiente de enviar por WhatsApp',
      customImageData: savedImageData,
      note: customNote.trim().slice(0, 5),
      price: Number(prices.custom),
      quantity: 1,
    };
    setCart((prev) => [...prev, newItem]);
    showToast('Palo personalizado agregado al carrito.');
    setActiveTab('carrito');
  };

  const updateCartQuantity = (cartId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.cartId !== cartId) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          if (item.type === 'stock') {
            const maxStock = Number(inventory[item.modelId] ?? 0);
            if (nextQty > maxStock) {
              showToast(`Stock máximo disponible: ${maxStock}`, 'error');
              return item;
            }
          }
          return { ...item, quantity: nextQty };
        })
        .filter(Boolean)
    );
  };

  const removeFromCart = (cartId) => {
    setCart((prev) => prev.filter((item) => item.cartId !== cartId));
  };

  const buildOrderSummaryText = (order) => {
    const lines = [];
    lines.push('🎉 *NUEVO PEDIDO - PALOS DE PIÑATA SLP* 🎉');
    lines.push(`*Cliente:* ${order.customerName}`);
    if (order.customerPhone) lines.push(`*Tel:* ${order.customerPhone}`);
    lines.push('');
    lines.push('*Productos:*');
    order.items.forEach((item) => {
      lines.push(`• ${item.quantity}x ${item.name} — $${item.price * item.quantity} MXN`);
      if (item.type === 'custom' && item.note) {
        lines.push(`  _Nombre corto: ${item.note}_`);
      }
    });
    lines.push('');
    if (order.deliveryType === 'domicilio') {
      lines.push(`*Entrega:* Envío a domicilio SLP (+ $${order.deliveryFee} MXN)`);
      lines.push(`*Dirección/Ref:* ${order.address || 'La envío en el siguiente mensaje'}`);
      lines.push(
        `*Fecha y hora:* ${
          order.deliveryDate ? formatDateEs(order.deliveryDate) : order.day
        } a las ${formatHourLabel(order.slot)}`
      );
    } else if (order.deliveryType === 'republica') {
      const envLabel =
        order.deliveryFee === 0 ? 'GRATIS (Mayoreo 5+ piezas)' : `+ $${order.deliveryFee} MXN`;
      lines.push(`*Entrega:* Envío al interior de la República (${envLabel})`);
      lines.push(`*Dirección / Estado / C.P.:* ${order.address || 'La envío en el siguiente mensaje'}`);
    } else {
      lines.push('*Entrega:* Tienda comercial en SLP (Sin costo extra)');
      lines.push(`*Punto:* ${order.store}`);
      lines.push(
        `*Fecha y hora:* ${
          order.deliveryDate ? formatDateEs(order.deliveryDate) : order.day
        } a las ${formatHourLabel(order.slot)}`
      );
    }
    lines.push(`*TOTAL A PAGAR:* $${order.total} MXN`);
    if (order.hasCustom) {
      lines.push('*Anticipo requerido (personalizados):* $100 MXN por pieza');
      lines.push('• STP CLABE: 646700208300002523');
      lines.push('• OXXO Tarjeta: 1200 0015 0046 9497');
      lines.push('_El pedido se realiza cuando la transferencia esté reflejada y la liquidación se realiza cuando el pedido está listo para entrega._');
    }
    lines.push('');
    if (order.hasCustom) {
      lines.push('⚠️ *Adjuntaré mi imagen vertical (11 x 45 cm) para el diseño personalizado en este chat.*');
    }
    if (order.deliveryType === 'domicilio' || order.deliveryType === 'republica') {
      lines.push('📍 *Compartiré mi ubicación/dirección exacta para el envío.*');
    }
    return lines.join('\n');
  };

  const handleConfirmOrder = async (e) => {
    e.preventDefault();
    if (!user) {
      showToast('Conectando con el servidor, intenta en un segundo.', 'error');
      return;
    }
    if (deliveryType !== 'republica' && (!selectedDate || !selectedSlot)) {
      showToast('Selecciona una fecha, día y horario disponible.', 'error');
      return;
    }
    if (deliveryType !== 'republica' && selectedDate < todayIso) {
      showToast('No puedes agendar en una fecha anterior a hoy.', 'error');
      return;
    }
    if (deliveryType !== 'republica') {
      const dayName = getDayNameFromIsoDate(selectedDate);
      const isOpen = schedule?.days?.[dayName]?.enabled && schedule?.days?.[dayName]?.slots?.[selectedSlot];
      const isBooked = bookedSlotsByDate[selectedDate]?.has(selectedSlot);
      const now = new Date();
      const [hh, mm] = selectedSlot.split(':').map(Number);
      const isPastToday = selectedDate === todayIso && hh * 60 + (mm || 0) <= now.getHours() * 60 + now.getMinutes();
      if (!isOpen || isBooked || isPastToday) {
        showToast('Ese horario ya no está disponible. Elige otro.', 'error');
        return;
      }
    }

    for (const item of cart) {
      if (item.type === 'stock') {
        const available = Number(inventory[item.modelId] ?? 0);
        if (item.quantity > available) {
          showToast(
            `Lo sentimos, solo quedan ${available} piezas de ${item.name}.`,
            'error'
          );
          return;
        }
      }
    }

    setIsSubmittingOrder(true);
    try {
      const storeChoice =
        selectedStore === 'Otra plaza cercana' && customStoreText.trim()
          ? `Otra plaza: ${customStoreText.trim()}`
          : selectedStore;

      const orderPayload = {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        items: cart.map((i) => ({
          type: i.type,
          modelId: i.modelId || null,
          name: i.name,
          quantity: i.quantity,
          price: i.price,
          note: i.note || '',
          customImageData: i.customImageData || null,
        })),
        subtotal,
        deliveryFee,
        total: grandTotal,
        deliveryType,
        store: deliveryType === 'tienda' ? storeChoice : '',
        address:
          deliveryType === 'domicilio' || deliveryType === 'republica'
            ? addressText.trim()
            : '',
        deliveryDate: deliveryType === 'republica' ? '' : selectedDate,
        day: deliveryType === 'republica' ? 'Envío por paquetería' : getDayNameFromIsoDate(selectedDate),
        slot: deliveryType === 'republica' ? '' : selectedSlot,
        hasCustom: hasCustomInCart,
        status: 'activo',
        createdAt: new Date().toISOString(),
      };

      const draftOrder = {
        id: `draft-${Date.now()}`,
        ...orderPayload,
        _isSaved: false,
      };
      setConfirmedOrder(draftOrder);
      showToast('Revisa tu resumen y toca "Enviar Pedido por WhatsApp" para confirmar.');
    } catch (err) {
      console.error('Error al preparar pedido:', err);
      showToast('Ocurrió un error al preparar el pedido. Intenta de nuevo.', 'error');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handleSendOrderViaWhatsApp = async () => {
    if (!confirmedOrder) return;
    if (confirmedOrder._isSaved) {
      window.open(
        `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
          buildOrderSummaryText(confirmedOrder)
        )}`,
        '_blank',
        'noopener,noreferrer'
      );
      return;
    }

    setIsSubmittingOrder(true);
    try {
      const { id: _ignoreId, _isSaved: _ignoreSaved, ...orderPayload } = confirmedOrder;

      let orderId = null;
      if (db && user?.uid !== 'local-user') {
        const ordersColRef = collection(db, 'artifacts', appId, 'public', 'data', 'orders');
        const docRef = await addDoc(ordersColRef, orderPayload);
        orderId = docRef.id;
      }

      const nextInventory = { ...inventory };
      let stockChanged = false;
      (orderPayload.items || []).forEach((item) => {
        if (item.type === 'stock' && item.modelId) {
          const current = Number(nextInventory[item.modelId] ?? 0);
          nextInventory[item.modelId] = Math.max(0, current - item.quantity);
          stockChanged = true;
        }
      });

      const savedOrder = {
        id: orderId || `local-${Date.now()}`,
        ...orderPayload,
        _isSaved: true,
      };

      if (!db || user?.uid === 'local-user') {
        const nextOrders = [savedOrder, ...orders];
        setOrders(nextOrders);
        writeLocal(STORAGE_KEYS.orders, nextOrders);
        if (stockChanged) {
          setInventory(nextInventory);
          writeLocal(STORAGE_KEYS.inventory, nextInventory);
        }
      } else if (stockChanged) {
        const inventoryRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'inventory');
        await setDoc(inventoryRef, nextInventory);
      }

      setConfirmedOrder(savedOrder);
      setCart([]);
      showToast('¡Pedido guardado y listo en WhatsApp!');

      window.open(
        `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
          buildOrderSummaryText(savedOrder)
        )}`,
        '_blank',
        'noopener,noreferrer'
      );
    } catch (err) {
      console.error('Error al guardar pedido:', err);
      showToast('Ocurrió un error al guardar el pedido. Intenta de nuevo.', 'error');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handleDiscardDraftOrder = () => {
    setConfirmedOrder(null);
    setCart([]);
    showToast('Pedido borrado. No se guardó en el sistema.');
  };

  const handleUnlockAdmin = (e) => {
    e.preventDefault();
    if (pinInput === adminPin) {
      setIsAdminUnlocked(true);
      setPinError('');
      setPinInput('');
    } else {
      setPinError('PIN incorrecto.');
    }
  };

  const handleUpdateStock = async (modelId, newValue) => {
    const qty = Math.max(0, parseInt(newValue, 10) || 0);
    const nextInv = { ...inventory, [modelId]: qty };
    try {
      setInventory(nextInv);
      if (db && user?.uid !== 'local-user') {
        const inventoryRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'inventory');
        await setDoc(inventoryRef, nextInv);
      } else {
        writeLocal(STORAGE_KEYS.inventory, nextInv);
      }
      showToast('Stock actualizado.');
    } catch (err) {
      console.error(err);
      showToast('Error al actualizar stock.', 'error');
    }
  };

  const handleSavePrices = async (e) => {
    e.preventDefault();
    const cleaned = {
      stock: Math.max(0, Number(priceDraft.stock) || 0),
      custom: Math.max(0, Number(priceDraft.custom) || 0),
      deliveryLocal: Math.max(0, Number(priceDraft.deliveryLocal) || 0),
      deliveryNational: Math.max(0, Number(priceDraft.deliveryNational) || 0),
    };
    try {
      setPrices(cleaned);
      setPriceDraft(cleaned);
      if (db && user?.uid !== 'local-user') {
        const settingsRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'settings');
        await setDoc(settingsRef, { prices: cleaned }, { merge: true });
      } else {
        writeLocal(STORAGE_KEYS.prices, cleaned);
      }
      showToast('¡Precios actualizados en toda la tienda!');
    } catch (err) {
      console.error(err);
      showToast('Error al guardar precios.', 'error');
    }
  };

  const handleUploadProductPhoto = (modelId, e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) {
      showToast('Selecciona una imagen válida.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const compressed = await compressImage(event.target.result);
        const next = { ...productImages, [modelId]: compressed };
        setProductImages(next);
        writeLocal(STORAGE_KEYS.productImages, next);
        if (db && user?.uid !== 'local-user') {
          const imagesRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'images');
          await setDoc(imagesRef, { productImages: next }, { merge: true });
        }
        showToast('Foto real 1 guardada en la nube.');
      } catch (err) {
        console.error(err);
        showToast('Error al guardar foto 1.', 'error');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadProductPhoto2 = (modelId, e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) {
      showToast('Selecciona una imagen válida.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const compressed = await compressImage(event.target.result);
        const next = { ...productImages2, [modelId]: compressed };
        setProductImages2(next);
        writeLocal(STORAGE_KEYS.productImages2, next);
        if (db && user?.uid !== 'local-user') {
          const imagesRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'images');
          await setDoc(imagesRef, { productImages2: next }, { merge: true });
        }
        showToast('Foto real 2 guardada en la nube.');
      } catch (err) {
        console.error(err);
        showToast('Error al guardar foto 2.', 'error');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadCustomSample = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) {
      showToast('Selecciona una imagen válida.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const compressed = await compressImage(event.target.result);
        setCustomSampleImage(compressed);
        writeLocal(STORAGE_KEYS.customSampleImage, compressed);
        if (db && user?.uid !== 'local-user') {
          const imagesRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'images');
          await setDoc(imagesRef, { customSampleImage: compressed }, { merge: true });
        }
        showToast('Foto de muestra de personalizado guardada.');
      } catch (err) {
        console.error(err);
        showToast('Error al guardar foto de muestra.', 'error');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveCustomSample = async () => {
    try {
      setCustomSampleImage(null);
      writeLocal(STORAGE_KEYS.customSampleImage, null);
      if (db && user?.uid !== 'local-user') {
        const imagesRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'images');
        await setDoc(imagesRef, { customSampleImage: null }, { merge: true });
      }
      showToast('Foto de muestra eliminada.');
    } catch (err) {
      console.error(err);
      showToast('Error al eliminar foto de muestra.', 'error');
    }
  };

  const handleToggleCustomVideoVisibility = async (videoId) => {
    const exists = visibleCustomVideos.includes(videoId);
    const next = exists
      ? visibleCustomVideos.filter((id) => id !== videoId)
      : [...visibleCustomVideos, videoId];
    try {
      setVisibleCustomVideos(next);
      writeLocal(STORAGE_KEYS.visibleCustomVideos, next);
      if (db && user?.uid !== 'local-user') {
        const settingsRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'settings');
        await setDoc(settingsRef, { visibleCustomVideos: next }, { merge: true });
      }
      showToast(
        next.length === 0
          ? 'Videos ocultos para los clientes.'
          : 'Visibilidad de videos actualizada.'
      );
    } catch (err) {
      console.error(err);
      showToast('Error al actualizar videos.', 'error');
    }
  };

  const handleHideAllCustomVideos = async () => {
    try {
      setVisibleCustomVideos([]);
      writeLocal(STORAGE_KEYS.visibleCustomVideos, []);
      if (db && user?.uid !== 'local-user') {
        const settingsRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'settings');
        await setDoc(settingsRef, { visibleCustomVideos: [] }, { merge: true });
      }
      showToast('Todos los videos ocultos para los clientes.');
    } catch (err) {
      console.error(err);
      showToast('Error al ocultar videos.', 'error');
    }
  };

  const handleToggleDay = async (day) => {
    const dayObj = schedule.days[day];
    const nextSchedule = {
      ...schedule,
      updatedAt: new Date().toISOString(),
      days: {
        ...schedule.days,
        [day]: {
          ...dayObj,
          enabled: !dayObj.enabled,
        },
      },
    };
    try {
      setSchedule(nextSchedule);
      if (db && user?.uid !== 'local-user') {
        const scheduleRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'schedule');
        await setDoc(scheduleRef, nextSchedule);
      } else {
        writeLocal(STORAGE_KEYS.schedule, nextSchedule);
      }
    } catch (err) {
      console.error(err);
      showToast('Error al actualizar el día.', 'error');
    }
  };

  const handleToggleSlot = async (day, slot) => {
    const dayObj = schedule.days[day];
    const nextSchedule = {
      ...schedule,
      updatedAt: new Date().toISOString(),
      days: {
        ...schedule.days,
        [day]: {
          ...dayObj,
          slots: {
            ...dayObj.slots,
            [slot]: !dayObj.slots?.[slot],
          },
        },
      },
    };
    try {
      setSchedule(nextSchedule);
      if (db && user?.uid !== 'local-user') {
        const scheduleRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'schedule');
        await setDoc(scheduleRef, nextSchedule);
      } else {
        writeLocal(STORAGE_KEYS.schedule, nextSchedule);
      }
    } catch (err) {
      console.error(err);
      showToast('Error al actualizar la hora.', 'error');
    }
  };

  const handleResetWeeklySchedule = async () => {
    const fresh = buildDefaultSchedule();
    try {
      setSchedule(fresh);
      if (db && user?.uid !== 'local-user') {
        const scheduleRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'schedule');
        await setDoc(scheduleRef, fresh);
      } else {
        writeLocal(STORAGE_KEYS.schedule, fresh);
      }
      showToast('Calendario semanal reiniciado para el lunes.');
    } catch (err) {
      console.error(err);
      showToast('Error al reiniciar calendario.', 'error');
    }
  };

  const handleChangePin = async (e) => {
    e.preventDefault();
    if (newPinInput.trim().length < 4) {
      showToast('El PIN debe tener al menos 4 dígitos.', 'error');
      return;
    }
    try {
      const nextPin = newPinInput.trim();
      setAdminPin(nextPin);
      if (db && user?.uid !== 'local-user') {
        const settingsRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'settings');
        await setDoc(settingsRef, { adminPin: nextPin }, { merge: true });
      } else {
        writeLocal(STORAGE_KEYS.pin, nextPin);
      }
      setNewPinInput('');
      showToast('PIN de administrador actualizado.');
    } catch (err) {
      console.error(err);
      showToast('Error al cambiar PIN.', 'error');
    }
  };

  const executeCancelOrder = async () => {
    if (!confirmCancelOrder) return;
    const order = confirmCancelOrder;
    try {
      const nextInventory = { ...inventory };
      let stockRestored = false;
      (order.items || []).forEach((item) => {
        if (item.type === 'stock' && item.modelId) {
          nextInventory[item.modelId] =
            Number(nextInventory[item.modelId] ?? 0) + Number(item.quantity || 0);
          stockRestored = true;
        }
      });

      if (db && user?.uid !== 'local-user') {
        const orderRef = doc(db, 'artifacts', appId, 'public', 'data', 'orders', order.id);
        await updateDoc(orderRef, { status: 'cancelado' });
        if (stockRestored) {
          const inventoryRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'inventory');
          await setDoc(inventoryRef, nextInventory);
        }
      } else {
        const nextOrders = orders.map((o) =>
          o.id === order.id ? { ...o, status: 'cancelado' } : o
        );
        setOrders(nextOrders);
        writeLocal(STORAGE_KEYS.orders, nextOrders);
        if (stockRestored) {
          setInventory(nextInventory);
          writeLocal(STORAGE_KEYS.inventory, nextInventory);
        }
      }

      showToast('Pedido cancelado y stock regresado al inventario.');
    } catch (err) {
      console.error(err);
      showToast('Error al cancelar el pedido.', 'error');
    } finally {
      setConfirmCancelOrder(null);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard?.writeText(text);
    setCopiedSummary(true);
    showToast('Resumen copiado al portapapeles.');
    setTimeout(() => setCopiedSummary(false), 2500);
  };

  const activeCustomVideos = useMemo(
    () => CUSTOM_VIDEOS.filter((v) => visibleCustomVideos.includes(v.id)),
    [visibleCustomVideos]
  );

  useEffect(() => {
    if (
      activeCustomVideos.length > 0 &&
      !activeCustomVideos.some((v) => v.id === selectedCustomVideoId)
    ) {
      setSelectedCustomVideoId(activeCustomVideos[0].id);
    }
  }, [activeCustomVideos, selectedCustomVideoId]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {lightboxVideo && (
        <div
          onClick={() => setLightboxVideo(null)}
          className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center p-4 cursor-zoom-out gap-3"
        >
          <button
            type="button"
            onClick={() => setLightboxVideo(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/90 text-slate-900 font-extrabold text-lg flex items-center justify-center shadow-lg hover:bg-white"
            aria-label="Cerrar video"
          >
            ✕
          </button>
          <p className="text-white font-extrabold text-sm bg-black/50 px-4 py-1.5 rounded-full">
            {lightboxVideo.title}
          </p>
          <video
            src={lightboxVideo.src}
            autoPlay
            loop
            playsInline
            controls
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-[92vw] rounded-2xl shadow-2xl bg-black cursor-default"
          />
        </div>
      )}

      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/90 text-slate-900 font-extrabold text-lg flex items-center justify-center shadow-lg hover:bg-white"
            aria-label="Cerrar imagen"
          >
            ✕
          </button>
          <img
            src={lightboxImage.src}
            alt={lightboxImage.alt}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[95vw] object-contain rounded-2xl shadow-2xl bg-white p-2 cursor-default"
          />
        </div>
      )}

      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold flex items-center gap-2 transition-all ${
            toast.type === 'error'
              ? 'bg-red-600 text-white'
              : 'bg-slate-900 text-white'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {confirmCancelOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-red-600">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="font-bold text-lg">¿Cancelar pedido?</h3>
            </div>
            <p className="text-sm text-slate-600">
              Se cancelará el pedido de{' '}
              <span className="font-semibold text-slate-900">
                {confirmCancelOrder.customerName}
              </span>{' '}
              y si incluye palos en existencia, las piezas se regresarán automáticamente al stock.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setConfirmCancelOrder(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200"
              >
                No, volver
              </button>
              <button
                onClick={executeCancelOrder}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-red-600 hover:bg-red-700"
              >
                Sí, cancelar y regresar stock
              </button>
            </div>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <button
            onClick={() => setActiveTab('catalogo')}
            className="flex items-center gap-2 text-left"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-600 via-fuchsia-600 to-blue-600 flex items-center justify-center text-white shadow-md">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-extrabold text-base sm:text-lg leading-tight bg-gradient-to-r from-pink-600 to-blue-600 bg-clip-text text-transparent">
                Palos de Piñata SLP
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
                San Luis Potosí, México • Personalizados y Stock
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('carrito')}
              className="relative flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="hidden sm:inline">Carrito</span>
              {totalItemsCount > 0 && (
                <span className="absolute -top-2 -right-2 min-w-[20px] h-5 px-1 rounded-full bg-pink-600 text-white text-xs font-bold flex items-center justify-center shadow">
                  {totalItemsCount}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 pb-2 flex gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('catalogo')}
            className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition flex items-center gap-1.5 ${
              activeTab === 'catalogo'
                ? 'bg-pink-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Package className="w-4 h-4" />
            En Existencia (${prices.stock})
          </button>
          <button
            onClick={() => setActiveTab('personalizado')}
            className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition flex items-center gap-1.5 ${
              activeTab === 'personalizado'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            Personalizado (${prices.custom})
          </button>
          <button
            onClick={() => setActiveTab('horarios')}
            className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition flex items-center gap-1.5 ${
              activeTab === 'horarios'
                ? 'bg-amber-500 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Calendar className="w-4 h-4" />
            Horarios
          </button>
          <button
            onClick={() => setActiveTab('carrito')}
            className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition flex items-center gap-1.5 ${
              activeTab === 'carrito'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            Pedido ({totalItemsCount})
          </button>
        </div>
      </header>

      {dbError && (
        <div className="max-w-6xl mx-auto px-4 mt-4 w-full">
          <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-700 text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{dbError}</span>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-6xl mx-auto px-4 py-6 w-full">
        {activeTab === 'catalogo' && (
          <div className="space-y-6">
            <div className="rounded-3xl bg-gradient-to-r from-pink-600 via-fuchsia-600 to-blue-600 text-white p-6 sm:p-8 shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="space-y-2 max-w-xl">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-xs font-bold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" /> Entrega en San Luis Potosí
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
                  ¡Haz que tu piñata brille con nuestros palos decorados!
                </h2>
                <p className="text-sm sm:text-base text-white/90">
                  Elige modelos en existencia por <strong>${prices.stock} MXN</strong> o diseña tu propio palo personalizado por <strong>${prices.custom} MXN</strong>.
                </p>
              </div>
              <button
                onClick={() => setActiveTab('personalizado')}
                className="px-5 py-3 rounded-2xl bg-white text-blue-700 font-extrabold text-sm shadow-md hover:bg-blue-50 transition flex items-center gap-2 shrink-0"
              >
                <Upload className="w-4 h-4" />
                Probar Simulador Personalizado
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-red-50 border-2 border-red-500 text-red-800 flex items-start gap-3 shadow-sm">
              <AlertTriangle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-extrabold uppercase tracking-wide text-red-700">
                  ¡Importante para tus entregas!
                </p>
                <p className="font-medium mt-0.5">
                  Si pides <strong>envío a domicilio (+ ${prices.deliveryLocal} MXN)</strong> o un <strong>palo personalizado</strong>, recuerda mandar tu <strong>ubicación/imagen por WhatsApp al 444 307 1580</strong> al terminar tu pedido.
                </p>
                <p className="font-medium mt-1 text-red-700">
                  <strong>Envíos a todo México (solo modelos en existencia):</strong> ${prices.deliveryNational} MXN, o <strong>ENVÍO GRATIS a partir de 5 piezas</strong> (mayoreo). También disponibles en <strong>Amazon</strong>.
                </p>
                <a
                  href={AMAZON_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 mt-2.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-900 font-extrabold text-xs shadow-sm transition"
                >
                  Adquiérelo en Amazon (envíos al interior de la República) →
                </a>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-extrabold text-slate-900">
                  Modelos en Existencia
                </h3>
                <span className="text-xs font-semibold text-slate-500 bg-white px-3 py-1 rounded-full border border-slate-200">
                  Stock actualizado en tiempo real
                </span>
              </div>

              {isLoadingData ? (
                <div className="text-center py-12 text-slate-500 font-medium">
                  Cargando inventario en tiempo real...
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {STOCK_MODELS.map((model) => {
                    const stock = Number(inventory[model.id] ?? 0);
                    const isOutOfStock = stock <= 0;
                    return (
                      <div
                        key={model.id}
                        className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between p-4 gap-3"
                      >
                        <div className="relative bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-center min-h-[260px]">
                          <span
                            className={`absolute top-2 right-2 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              isOutOfStock
                                ? 'bg-red-100 text-red-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {isOutOfStock ? 'Agotado' : `${stock} disp.`}
                          </span>
                          {productImages[model.id] || productImages2[model.id] ? (
                            <div className="flex items-center justify-center gap-2 h-64 w-full px-3 py-2">
                              {productImages[model.id] && (
                                <img
                                  src={productImages[model.id]}
                                  alt={`${model.name} - Foto 1`}
                                  onClick={() =>
                                    setLightboxImage({
                                      src: productImages[model.id],
                                      alt: `${model.name} - Foto 1`,
                                    })
                                  }
                                  className={`h-full object-contain cursor-zoom-in transition hover:scale-[1.03] ${
                                    productImages2[model.id] ? 'w-1/2' : 'w-full'
                                  }`}
                                  title="Toca para ver en grande"
                                />
                              )}
                              {productImages2[model.id] && (
                                <img
                                  src={productImages2[model.id]}
                                  alt={`${model.name} - Foto 2`}
                                  onClick={() =>
                                    setLightboxImage({
                                      src: productImages2[model.id],
                                      alt: `${model.name} - Foto 2`,
                                    })
                                  }
                                  className={`h-full object-contain cursor-zoom-in transition hover:scale-[1.03] ${
                                    productImages[model.id] ? 'w-1/2' : 'w-full'
                                  }`}
                                  title="Toca para ver en grande"
                                />
                              )}
                            </div>
                          ) : (
                            <StockStickPreview model={model} />
                          )}
                        </div>
                        <div className="space-y-1">
                          <h4 className="font-extrabold text-base text-slate-900">
                            {model.name}
                          </h4>
                          <p className="text-xs text-slate-500 leading-relaxed">
                            {model.description}
                          </p>
                        </div>
                        {STOCK_VIDEOS[model.id] && (
                          <button
                            type="button"
                            onClick={() =>
                              setLightboxVideo({
                                src: STOCK_VIDEOS[model.id],
                                title: `Video real: ${model.name}`,
                              })
                            }
                            className="w-full py-1.5 px-3 rounded-xl bg-blue-50 border border-blue-200 hover:bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center gap-1.5 transition"
                          >
                            <Video className="w-3.5 h-3.5" />
                            Ver video real
                          </button>
                        )}
                        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                          <span className="text-lg font-extrabold text-slate-900">
                            ${prices.stock}{' '}
                            <span className="text-xs font-semibold text-slate-500">
                              MXN
                            </span>
                          </span>
                          <button
                            type="button"
                            disabled={isOutOfStock}
                            onClick={() => addStockItemToCart(model)}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                              isOutOfStock
                                ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                : 'bg-pink-600 text-white hover:bg-pink-700'
                            }`}
                          >
                            {isOutOfStock ? 'Agotado' : 'Agregar'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'personalizado' && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
            <div className="flex flex-col md:flex-row gap-8 items-start">
              <div className="w-full md:w-1/2 flex flex-col items-center">
                <div className="w-full bg-slate-50 rounded-3xl border border-slate-200 p-6 flex flex-col items-center">
                  <div className="flex flex-col items-center justify-center py-2">
                    <TinselTop colors={CUSTOM_PREVIEW_STYLE.tinsel} />
                    <div className="relative w-7 h-72 rounded-sm overflow-hidden shadow-lg flex flex-col border border-black/15 bg-white">
                      <div
                        className="h-9 w-full relative"
                        style={{
                          backgroundColor: CUSTOM_PREVIEW_STYLE.top,
                          backgroundImage:
                            'radial-gradient(rgba(255,255,255,0.45) 1px, transparent 1px)',
                          backgroundSize: '5px 5px',
                        }}
                      />
                      <div className="flex-1 w-full bg-white relative overflow-hidden flex items-center justify-center">
                        {customImage ? (
                          <img
                            src={customImage}
                            alt="Diseño personalizado"
                            className="w-full h-full object-cover pointer-events-none select-none"
                            style={{
                              transform: `translate(${customOffsetX}px, ${customOffsetY}px) scale(${customZoom})`,
                              transformOrigin: 'center center',
                            }}
                          />
                        ) : (
                          <div className="text-[7px] font-extrabold text-slate-400 text-center -rotate-90 whitespace-nowrap select-none tracking-widest">
                            ÁREA 11 x 45 CM
                          </div>
                        )}
                        <div
                          className="absolute inset-0 pointer-events-none"
                          style={{
                            background:
                              'linear-gradient(90deg, rgba(0,0,0,0.3) 0%, rgba(255,255,255,0.22) 28%, rgba(255,255,255,0.06) 52%, rgba(0,0,0,0.34) 100%)',
                          }}
                        />
                      </div>
                      <div
                        className="h-9 w-full relative"
                        style={{
                          backgroundColor: CUSTOM_PREVIEW_STYLE.bottom,
                          backgroundImage:
                            'radial-gradient(rgba(255,255,255,0.45) 1px, transparent 1px)',
                          backgroundSize: '5px 5px',
                        }}
                      />
                      <div className="h-12 w-full bg-neutral-900 border-t border-black/30" />
                    </div>
                    <div className="w-4 h-7 border-2 border-neutral-300 rounded-b-full -mt-1 bg-transparent" />
                  </div>
                  <p className="text-[11px] text-slate-500 text-center mt-2">
                    <strong>Nota realista:</strong> El espacio de impresión mide{' '}
                    <strong>11 cm de ancho x 45 cm de largo</strong>. Al ser cilíndrico, las imágenes anchas pierden proporción.
                  </p>
                </div>
              </div>

              <div className="w-full md:w-1/2 space-y-5">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold mb-2">
                    Bajo pedido • 3 a 4 días hábiles
                  </span>
                  <h2 className="text-2xl font-extrabold text-slate-900">
                    Palo Personalizado — ${prices.custom} MXN
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Largo total 75 cm (área de imagen de <strong>11 cm de ancho x 45 cm de largo</strong>). No requiere existencias.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-red-50 border-2 border-red-500 text-red-800 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <p className="text-xs sm:text-sm font-bold">
                    ¡IMPORTANTE! No olvides enviar tu imagen por WhatsApp al 444 307 1580 al finalizar tu pedido.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-3">
                  <p className="text-xs font-extrabold text-amber-900 uppercase tracking-wide">
                    Guía de imagen recomendada (11 x 45 cm)
                  </p>
                  <p className="text-xs text-amber-800 leading-relaxed">
                    Para que tu palo quede increíble y no se vea feo ni desproporcionado, elige una imagen <strong>vertical y delgada</strong> (1 solo personaje alto o pocos apilados hacia arriba). <strong>No uses fotos horizontales ni con muchos personajes a lo ancho.</strong>
                  </p>
                  <div className="flex items-center justify-center gap-6 pt-1">
                    <div className="flex flex-col items-center gap-1">
                      <div className="w-10 h-28 rounded-lg border-2 border-emerald-600 bg-white flex flex-col items-center justify-center gap-1 p-1 shadow-sm">
                        <div className="w-5 h-5 rounded-full bg-emerald-200" />
                        <div className="w-6 h-12 rounded-md bg-emerald-100" />
                      </div>
                      <span className="text-[10px] font-extrabold text-emerald-700">✓ SÍ (Vertical)</span>
                      <span className="text-[9px] text-slate-500 font-semibold">11 x 45 cm</span>
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <div className="w-28 h-14 rounded-lg border-2 border-red-500 bg-white flex items-center justify-center gap-1 p-1 relative opacity-80">
                        <div className="w-5 h-5 rounded-full bg-red-200" />
                        <div className="w-5 h-5 rounded-full bg-red-200" />
                        <div className="w-5 h-5 rounded-full bg-red-200" />
                      </div>
                      <span className="text-[10px] font-extrabold text-red-600">✗ NO (Horizontal)</span>
                      <span className="text-[9px] text-slate-500 font-semibold">Se deforma</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-bold text-slate-800">
                    1. Sube una imagen vertical para previsualizar
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-3 px-4 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/50 hover:bg-blue-50 text-blue-700 font-bold text-sm flex items-center justify-center gap-2 transition"
                  >
                    <Upload className="w-4 h-4" />
                    {customImageName ? `Cambiar: ${customImageName}` : 'Elegir imagen de mi galería'}
                  </button>
                  {customImage && (
                    <button
                      type="button"
                      onClick={handleClearCustomImage}
                      className="w-full py-2 px-4 rounded-xl bg-red-50 border border-red-200 hover:bg-red-100 text-red-700 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Borrar / quitar imagen subida
                    </button>
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 space-y-2 text-xs text-slate-800">
                  <p className="font-extrabold text-blue-900 uppercase tracking-wide">
                    Anticipo y datos de depósito (Personalizados)
                  </p>
                  <p className="font-semibold">
                    Anticipo: <strong>$100 MXN</strong> por palo personalizado.
                  </p>
                  <div className="p-3 rounded-xl bg-white border border-blue-200 space-y-1">
                    <p><strong>Banco:</strong> STP</p>
                    <p><strong>Cuenta CLABE:</strong> <span className="font-mono font-bold">646700208300002523</span></p>
                    <p><strong>Depósito a tarjeta en OXXO:</strong> <span className="font-mono font-bold">1200 0015 0046 9497</span></p>
                  </div>
                  <p className="text-[11px] text-slate-700 leading-relaxed">
                    El pedido se realiza cuando la transferencia esté reflejada y la liquidación se realiza cuando el pedido está listo para entrega.
                  </p>
                </div>

                {customImage && (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                      <span className="flex items-center gap-1"><ZoomIn className="w-3.5 h-3.5" /> Zoom</span>
                      <span>{Math.round(customZoom * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.6"
                      max="3"
                      step="0.1"
                      value={customZoom}
                      onChange={(e) => setCustomZoom(Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1 mb-1">
                          <Move className="w-3 h-3" /> Izq / Der
                        </span>
                        <input
                          type="range"
                          min="-80"
                          max="80"
                          value={customOffsetX}
                          onChange={(e) => setCustomOffsetX(Number(e.target.value))}
                          className="w-full accent-blue-600"
                        />
                      </div>
                      <div>
                        <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1 mb-1">
                          <Move className="w-3 h-3" /> Arriba / Abajo
                        </span>
                        <input
                          type="range"
                          min="-120"
                          max="120"
                          value={customOffsetY}
                          onChange={(e) => setCustomOffsetY(Number(e.target.value))}
                          className="w-full accent-blue-600"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-sm font-bold text-slate-800">
                    2. Nombre corto para tu diseño (opcional, máximo 5 letras)
                  </label>
                  <input
                    type="text"
                    maxLength={5}
                    value={customNote}
                    onChange={(e) => setCustomNote(e.target.value.slice(0, 5))}
                    placeholder="Ej: Mateo, Sofía, Ana..."
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Solo cabe un nombre corto (máx. 5 letras).</span>
                    <span className="font-bold">{customNote.length}/5</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={addCustomItemToCart}
                  className="w-full py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm shadow-md transition flex items-center justify-center gap-2"
                >
                  <ShoppingCart className="w-4 h-4" />
                  Agregar Palo Personalizado (${prices.custom} MXN)
                </button>
              </div>
            </div>

            {/* EJEMPLOS AL FINAL (SOLO SE MUESTRAN SI TÚ LOS ACTIVAS EN ADMIN) */}
            {(activeCustomVideos.length > 0 || customSampleImage) && (
              <div className="pt-6 border-t border-slate-200 space-y-4">
                <h3 className="text-lg font-extrabold text-slate-900 text-center">
                  Ejemplos de personalizados terminados
                </h3>
                <div
                  className={`grid grid-cols-1 ${
                    activeCustomVideos.length > 0 && customSampleImage
                      ? 'md:grid-cols-2'
                      : 'max-w-md mx-auto'
                  } gap-4 items-start`}
                >
                  {activeCustomVideos.length > 0 && (
                    <div className="w-full p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-3">
                      <span className="text-[11px] font-bold uppercase text-slate-500">
                        Videos reales de personalizados terminados
                      </span>
                      <div className="flex flex-wrap justify-center gap-1.5">
                        {activeCustomVideos.map((vid) => (
                          <button
                            key={vid.id}
                            type="button"
                            onClick={() => setSelectedCustomVideoId(vid.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                              selectedCustomVideoId === vid.id
                                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {vid.label}
                          </button>
                        ))}
                      </div>
                      {(() => {
                        const activeVid =
                          activeCustomVideos.find((v) => v.id === selectedCustomVideoId) ||
                          activeCustomVideos[0];
                        return (
                          <video
                            key={activeVid.id}
                            src={activeVid.url}
                            preload="none"
                            loop
                            playsInline
                            controls
                            className="w-full max-w-[260px] max-h-96 mx-auto rounded-xl shadow-md bg-slate-900 object-contain"
                          />
                        );
                      })()}
                    </div>
                  )}

                  {customSampleImage && (
                    <div className="w-full p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2">
                      <span className="text-[11px] font-bold uppercase text-slate-500">
                        Ejemplo de producto real terminado (toca para ampliar)
                      </span>
                      <img
                        src={customSampleImage}
                        alt="Ejemplo real de palo personalizado"
                        onClick={() =>
                          setLightboxImage({
                            src: customSampleImage,
                            alt: 'Ejemplo real de palo personalizado',
                          })
                        }
                        className="h-56 mx-auto object-contain rounded-xl cursor-zoom-in transition hover:scale-[1.03]"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'horarios' && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-6 h-6 text-amber-500" />
                  Horarios de Entrega Disponibles
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Entregas personales en San Luis Potosí de lunes a sábado (se actualiza en tiempo real).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('catalogo')}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold transition shrink-0"
              >
                Ir al Catálogo
              </button>
            </div>

            {availableDays.length === 0 ? (
              <div className="p-6 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-sm font-semibold text-center">
                Por el momento no hay horarios habilitados. Escríbenos por WhatsApp al 444 307 1580.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {DAYS_OF_WEEK.map((day) => {
                  const cfg = schedule?.days?.[day];
                  const isEnabled = cfg?.enabled;
                  const openMorning = MORNING_SLOTS.filter((s) => isEnabled && cfg?.slots?.[s]);
                  const openAfternoon = AFTERNOON_SLOTS.filter((s) => isEnabled && cfg?.slots?.[s]);
                  return (
                    <div
                      key={day}
                      className={`p-4 rounded-2xl border space-y-3 ${
                        isEnabled ? 'bg-slate-50 border-slate-200' : 'bg-slate-100 border-slate-200 opacity-60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="font-extrabold text-slate-900">{day}</h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            isEnabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {isEnabled ? 'Abierto' : 'Cerrado'}
                        </span>
                      </div>
                      {isEnabled && (
                        <div className="space-y-2">
                          {openMorning.length > 0 && (
                            <div>
                              <span className="text-[10px] font-bold uppercase text-slate-500">Mañana</span>
                              <div className="flex flex-wrap gap-1.5 mt-1">
                                {openMorning.map((s) => (
                                  <span key={s} className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700">
                                    {formatHourLabel(s)}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                          {openAfternoon.length > 0 && (
                            <div>
                              <span className="text-[10px] font-bold uppercase text-slate-500">Tarde</span>
                              <div className="flex flex-wrap gap-1.5 mt-1">
                                {openAfternoon.map((s) => (
                                  <span key={s} className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700">
                                    {formatHourLabel(s)}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'carrito' && (
          <div className="max-w-3xl mx-auto space-y-6">
            {confirmedOrder ? (
              <div className="bg-white rounded-3xl border-2 border-emerald-500 shadow-lg p-6 sm:p-8 space-y-5">
                <div className="flex items-center gap-3 text-emerald-700">
                  <CheckCircle2 className="w-8 h-8 shrink-0" />
                  <div>
                    <h2 className="text-xl sm:text-2xl font-extrabold">
                      {confirmedOrder._isSaved ? '¡Pedido Guardado y Enviado!' : 'Revisa tu Pedido antes de Enviar'}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600">
                      {confirmedOrder._isSaved
                        ? 'Tu pedido ya quedó registrado en el sistema y tu horario está apartado.'
                        : 'Aún NO se guarda en el sistema. Se guardará cuando presiones "Enviar Pedido por WhatsApp".'}
                    </p>
                  </div>
                </div>

                {confirmedOrder.hasCustom && (
                  <div className="p-4 rounded-2xl bg-red-50 border border-red-300 text-red-800 text-sm font-bold flex items-start gap-2">
                    <AlertTriangle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
                    <span>• Adjunta tu imagen vertical (11 x 45 cm) para el palo personalizado en el chat de WhatsApp.</span>
                  </div>
                )}

                <pre className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-800 whitespace-pre-wrap font-sans leading-relaxed">
                  {buildOrderSummaryText(confirmedOrder)}
                </pre>

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    disabled={isSubmittingOrder}
                    onClick={handleSendOrderViaWhatsApp}
                    className="flex-1 py-3.5 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow-md transition flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-5 h-5" />
                    {isSubmittingOrder ? 'Guardando...' : 'Enviar Pedido por WhatsApp'}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(buildOrderSummaryText(confirmedOrder))}
                    className="py-3.5 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm transition flex items-center justify-center gap-2"
                  >
                    {copiedSummary ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    Copiar resumen
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  {!confirmedOrder._isSaved ? (
                    <button
                      type="button"
                      onClick={handleDiscardDraftOrder}
                      className="text-xs sm:text-sm font-bold text-red-600 hover:text-red-700 flex items-center gap-1.5"
                    >
                      <Trash2 className="w-4 h-4" />
                      Borrar pedido
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmedOrder(null);
                        setActiveTab('catalogo');
                      }}
                      className="text-xs sm:text-sm font-bold text-blue-600 hover:text-blue-700"
                    >
                      Hacer otro pedido
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setConfirmedOrder(null)}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-700"
                  >
                    Volver a editar
                  </button>
                </div>
              </div>
            ) : cart.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-4">
                <ShoppingCart className="w-12 h-12 text-slate-300 mx-auto" />
                <h2 className="text-xl font-extrabold text-slate-800">Tu carrito está vacío</h2>
                <p className="text-sm text-slate-500">Agrega modelos en existencia o diseña tu palo personalizado.</p>
                <div className="flex justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('catalogo')}
                    className="px-5 py-2.5 rounded-xl bg-pink-600 text-white text-sm font-bold hover:bg-pink-700"
                  >
                    Ver Catálogo
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('personalizado')}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700"
                  >
                    Personalizar
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleConfirmOrder} className="space-y-6">
                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4">
                  <h2 className="text-xl font-extrabold text-slate-900">Tu Pedido ({totalItemsCount})</h2>
                  <div className="divide-y divide-slate-100">
                    {cart.map((item) => (
                      <div key={item.cartId} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-slate-900 truncate">{item.name}</p>
                          {item.note && (
                            <p className="text-xs text-slate-500">Nombre corto: {item.note}</p>
                          )}
                          <p className="text-xs font-semibold text-emerald-700 mt-0.5">
                            ${item.price * item.quantity} MXN
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(item.cartId, -1)}
                            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-6 text-center text-sm font-bold">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(item.cartId, 1)}
                            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.cartId)}
                            className="w-8 h-8 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center ml-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4">
                  <h3 className="font-extrabold text-lg text-slate-900">Datos de entrega</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Tu nombre *</label>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Ej: Roberto Flores"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Tu WhatsApp *</label>
                      <input
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="Ej: 444 123 4567"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setDeliveryType('tienda')}
                      className={`p-3 rounded-2xl border text-left transition ${
                        deliveryType === 'tienda'
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      <Store className="w-4 h-4 mb-1" />
                      <p className="font-bold text-xs">Tienda SLP</p>
                      <p className="text-[11px] opacity-80">Sin costo extra</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeliveryType('domicilio')}
                      className={`p-3 rounded-2xl border text-left transition ${
                        deliveryType === 'domicilio'
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      <Truck className="w-4 h-4 mb-1" />
                      <p className="font-bold text-xs">Domicilio SLP</p>
                      <p className="text-[11px] opacity-80">+ ${prices.deliveryLocal} MXN</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeliveryType('republica')}
                      className={`p-3 rounded-2xl border text-left transition ${
                        deliveryType === 'republica'
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      <Package className="w-4 h-4 mb-1" />
                      <p className="font-bold text-xs">Todo México</p>
                      <p className="text-[11px] opacity-80">
                        {isFreeShippingWholesale ? 'GRATIS (5+ pzas)' : `+ $${prices.deliveryNational} MXN`}
                      </p>
                    </button>
                  </div>

                  {deliveryType === 'tienda' && (
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-700">Punto de entrega en SLP</label>
                      <select
                        value={selectedStore}
                        onChange={(e) => setSelectedStore(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                      >
                        {SLP_STORES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                      {selectedStore === 'Otra plaza cercana' && (
                        <input
                          type="text"
                          value={customStoreText}
                          onChange={(e) => setCustomStoreText(e.target.value)}
                          placeholder="Escribe el nombre de la plaza o lugar"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                        />
                      )}
                    </div>
                  )}

                  {(deliveryType === 'domicilio' || deliveryType === 'republica') && (
                    <div className="space-y-3">
                      {deliveryType === 'republica' && stockItemsCount < 5 && (
                        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs space-y-2">
                          <p className="font-bold">
                            ¿Llevas menos de 5 piezas? También puedes pedirlo directo en Amazon:
                          </p>
                          <a
                            href={AMAZON_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-900 font-extrabold text-xs shadow-sm transition"
                          >
                            Adquiérelo en Amazon (envíos al interior de la República) →
                          </a>
                        </div>
                      )}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          {deliveryType === 'domicilio' ? 'Dirección o colonia en SLP' : 'Ciudad, Estado y C.P.'}
                        </label>
                        <input
                          type="text"
                          value={addressText}
                          onChange={(e) => setAddressText(e.target.value)}
                          placeholder={
                            deliveryType === 'domicilio'
                              ? 'Ej: Col. Valle Dorado, calle...'
                              : 'Ej: Guadalajara, Jalisco, C.P. 44100'
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                        />
                      </div>
                    </div>
                  )}

                  {deliveryType !== 'republica' && (
                    <div className="space-y-3 pt-2 border-t border-slate-100">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Fecha de entrega *</label>
                        <input
                          type="date"
                          required
                          min={todayIso}
                          max={maxDateIso}
                          value={selectedDate}
                          onChange={(e) => handleDateChange(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">Horario disponible *</label>
                        {activeDaySlots.morning.length === 0 && activeDaySlots.afternoon.length === 0 ? (
                          <p className="text-xs text-red-600 font-semibold">
                            No hay horarios disponibles para esta fecha. Elige otro día.
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {[...activeDaySlots.morning, ...activeDaySlots.afternoon].map((slot) => (
                              <button
                                key={slot}
                                type="button"
                                onClick={() => setSelectedSlot(slot)}
                                className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                                  selectedSlot === slot
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                }`}
                              >
                                {formatHourLabel(slot)}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-3">
                  <div className="flex justify-between text-sm text-slate-600">
                    <span>Subtotal</span>
                    <span className="font-bold text-slate-900">${subtotal} MXN</span>
                  </div>
                  <div className="flex justify-between text-sm text-slate-600">
                    <span>Envío</span>
                    <span className="font-bold text-slate-900">
                      {deliveryFee === 0 ? 'GRATIS' : `$${deliveryFee} MXN`}
                    </span>
                  </div>
                  <div className="flex justify-between text-lg font-extrabold text-slate-900 pt-2 border-t border-slate-100">
                    <span>Total a pagar</span>
                    <span>${grandTotal} MXN</span>
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmittingOrder}
                    className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow-md transition"
                  >
                    Ver resumen y enviar por WhatsApp
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {activeTab === 'admin' && (
          <div className="max-w-4xl mx-auto space-y-6">
            {!isAdminUnlocked ? (
              <form
                onSubmit={handleUnlockAdmin}
                className="max-w-sm mx-auto bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4 text-center"
              >
                <Shield className="w-10 h-10 text-slate-800 mx-auto" />
                <h2 className="text-xl font-extrabold text-slate-900">Modo Administrador</h2>
                <input
                  type="password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Ingresa tu PIN"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-center text-sm"
                />
                {pinError && <p className="text-xs font-bold text-red-600">{pinError}</p>}
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-bold text-sm hover:bg-slate-800"
                >
                  Entrar
                </button>
              </form>
            ) : (
              <div className="space-y-6">
                <div className="bg-white rounded-3xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Shield className="w-6 h-6 text-emerald-600" />
                    <div>
                      <h2 className="font-extrabold text-lg text-slate-900">Panel de Administrador</h2>
                      <p className="text-xs font-bold text-blue-700 flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5" /> Visitas a la tienda: {visitCount}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAdminUnlocked(false)}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Salir
                  </button>
                </div>

                {/* Videos visibles de personajes en Personalizado */}
                <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                      <Video className="w-4 h-4 text-blue-600" />
                      Videos y foto de muestra en Personalizado
                    </h3>
                    {visibleCustomVideos.length > 0 && (
                      <button
                        type="button"
                        onClick={handleHideAllCustomVideos}
                        className="px-3 py-1.5 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-bold hover:bg-red-100 flex items-center gap-1.5 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Ocultar todos los videos
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {CUSTOM_VIDEOS.map((vid) => {
                      const active = visibleCustomVideos.includes(vid.id);
                      return (
                        <button
                          key={vid.id}
                          type="button"
                          onClick={() => handleToggleCustomVideoVisibility(vid.id)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                            active
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-slate-50 text-slate-600 border-slate-200'
                          }`}
                        >
                          {active ? '✓ ' : '+ '}
                          {vid.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <label className="px-4 py-2 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold cursor-pointer hover:bg-blue-100 flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5" />
                      {customSampleImage ? 'Cambiar foto de muestra' : 'Subir foto de muestra'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleUploadCustomSample}
                      />
                    </label>
                    {customSampleImage && (
                      <button
                        type="button"
                        onClick={handleRemoveCustomSample}
                        className="text-xs font-bold text-red-600 hover:underline flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Quitar foto de muestra
                      </button>
                    )}
                  </div>
                </div>

                {/* Precios */}
                <form onSubmit={handleSavePrices} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
                  <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-emerald-600" /> Precios (MXN)
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Existencia</label>
                      <input
                        type="number"
                        value={priceDraft.stock}
                        onChange={(e) => setPriceDraft({ ...priceDraft, stock: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Personalizado</label>
                      <input
                        type="number"
                        value={priceDraft.custom}
                        onChange={(e) => setPriceDraft({ ...priceDraft, custom: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Envío SLP</label>
                      <input
                        type="number"
                        value={priceDraft.deliveryLocal}
                        onChange={(e) => setPriceDraft({ ...priceDraft, deliveryLocal: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Envío México</label>
                      <input
                        type="number"
                        value={priceDraft.deliveryNational}
                        onChange={(e) => setPriceDraft({ ...priceDraft, deliveryNational: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                  >
                    Guardar precios
                  </button>
                </form>

                {/* Inventario en Existencia */}
                <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
                  <h3 className="font-extrabold text-base text-slate-900">
                    Inventario en Existencia
                  </h3>
                  <div className="space-y-3">
                    {STOCK_MODELS.map((model) => (
                      <div
                        key={model.id}
                        className="p-3.5 rounded-2xl border border-slate-200 flex items-center justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <p className="font-bold text-sm text-slate-900">
                            {model.name}
                          </p>
                          <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-blue-600">
                            <label className="cursor-pointer hover:underline">
                              Subir Foto 1
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => handleUploadProductPhoto(model.id, e)}
                              />
                            </label>
                            <label className="cursor-pointer hover:underline">
                              Subir Foto 2
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => handleUploadProductPhoto2(model.id, e)}
                              />
                            </label>
                          </div>
                        </div>
                        <input
                          type="number"
                          min="0"
                          value={inventory[model.id] ?? 0}
                          onChange={(e) => handleUpdateStock(model.id, e.target.value)}
                          className="w-20 px-3 py-1.5 rounded-xl border border-slate-300 text-center text-sm font-bold text-slate-900"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Pedidos */}
                <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
                  <h3 className="font-extrabold text-base text-slate-900">Pedidos registrados ({orders.length})</h3>
                  {orders.length === 0 ? (
                    <p className="text-xs text-slate-500">Aún no hay pedidos guardados.</p>
                  ) : (
                    <div className="space-y-2">
                      {orders.map((ord) => (
                        <div key={ord.id} className="p-3 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                          <div>
                            <p className="font-bold text-slate-900">
                              {ord.customerName} • ${ord.total} MXN{' '}
                              <span className={ord.status === 'cancelado' ? 'text-red-600' : 'text-emerald-600'}>
                                ({ord.status})
                              </span>
                            </p>
                            <p className="text-slate-500">
                              {ord.deliveryDate || ord.day} {ord.slot ? formatHourLabel(ord.slot) : ''} • {ord.store || ord.address}
                            </p>
                          </div>
                          {ord.status !== 'cancelado' && (
                            <button
                              type="button"
                              onClick={() => setConfirmCancelOrder(ord)}
                              className="px-3 py-1.5 rounded-lg bg-red-50 text-red-600 font-bold hover:bg-red-100 shrink-0"
                            >
                              Cancelar pedido
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Horarios y PIN */}
                <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-extrabold text-base text-slate-900">Calendario semanal</h3>
                    <button
                      type="button"
                      onClick={handleResetWeeklySchedule}
                      className="text-xs font-bold text-amber-600 hover:underline flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Reiniciar semana
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {DAYS_OF_WEEK.map((day) => {
                      const dCfg = schedule?.days?.[day] || { enabled: false, slots: {} };
                      return (
                        <div key={day} className="p-3 rounded-2xl border border-slate-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-xs">{day}</span>
                            <button
                              type="button"
                              onClick={() => handleToggleDay(day)}
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                                dCfg.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {dCfg.enabled ? 'Abierto' : 'Cerrado'}
                            </button>
                          </div>
                          {dCfg.enabled && (
                            <div className="flex flex-wrap gap-1">
                              {ALL_SLOTS.map((slot) => (
                                <button
                                  key={slot}
                                  type="button"
                                  onClick={() => handleToggleSlot(day, slot)}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                    dCfg.slots?.[slot]
                                      ? 'bg-amber-500 text-white border-amber-500'
                                      : 'bg-white text-slate-400 border-slate-200'
                                  }`}
                                >
                                  {slot}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <form onSubmit={handleChangePin} className="flex gap-2 pt-3 border-t border-slate-100">
                    <input
                      type="text"
                      value={newPinInput}
                      onChange={(e) => setNewPinInput(e.target.value)}
                      placeholder="Nuevo PIN (mín. 4 dígitos)"
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
                    >
                      Cambiar PIN
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-6xl mx-auto px-4 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-pink-600" />
            <span>San Luis Potosí, México • WhatsApp: 444 307 1580</span>
          </div>
          <button
            onClick={() => setActiveTab('admin')}
            className="text-slate-400 hover:text-slate-700 font-semibold flex items-center gap-1 transition"
          >
            <Lock className="w-3 h-3" />
            Modo Administrador
          </button>
        </div>
      </footer>

      <a
        href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
          'Hola! Tengo una duda sobre los palos de piñata.'
        )}`}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-5 right-5 z-40 flex items-center gap-2 px-4 py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow-xl transition hover:scale-105"
      >
        <MessageCircle className="w-5 h-5" />
        <span>¿Dudas? Escríbenos</span>
      </a>
    </div>
  );
}
