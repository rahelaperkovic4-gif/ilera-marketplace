import React, { useState, useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Search, Plus, Heart, User, LogOut, Camera, MapPin,
  Sparkles, ShoppingBag, X, ShieldCheck, ArrowRight, ArrowUp,
  MessageCircle, Send, Trash2, Award, AtSign, Edit3, Users,
  SlidersHorizontal, ArrowLeft, ChevronLeft, ChevronRight,
  Image as ImageIcon, Tag, Home, Columns2, Columns3, LayoutGrid
} from 'lucide-react';

const SUPABASE_URL = 'https://wzvzqvonkomizwjivhfb.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind6dnpxdm9ua29taXp3aml2aGZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNzIzMzksImV4cCI6MjExMjk0ODMzOX0.o_Mg4Z9Dm1eNqWjC5ljwW221zbP6oayDV1Zspv_UlFs';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const CATEGORIES = ['Sve', 'Žene', 'Muškarci', 'Djeca', 'Obuća', 'Torbe i dodaci', 'Dom i ostalo'];
const CONDITIONS = ['Novo s etiketom', 'Novo bez etikete', 'Vrlo dobro', 'Dobro'];
const ITEM_STATUSES = ['Dostupno', 'Rezervirano', 'Prodano'];
const FOUNDER_MIN_LISTINGS = 3;
const FOUNDER_MAX_COUNT = 50;
const GRID_SIZE_OPTIONS = [
  { value: 'compact', label: 'Malo' },
  { value: 'medium', label: 'Srednje' },
  { value: 'large', label: 'Veliko' }
];
const SORT_OPTIONS = [
  { value: 'newest', label: 'Najnovije' },
  { value: 'price_asc', label: 'Cijena: niža → viša' },
  { value: 'price_desc', label: 'Cijena: viša → niža' }
];
const QUICK_REPLIES = [
  'Je li još dostupno?',
  'Može li niža cijena?',
  'Koje su mjere artikla?'
];
const CHAT_IMAGE_PREFIX = '[SLIKA]';
const CHAT_OFFER_PREFIX = '[PONUDA]';
const LOCAL_FAVORITES_KEY = 'ilera_favorites_v1';
const LOCAL_GRID_SIZE_KEY = 'ilera_grid_size_v1';
const LOCAL_FOUNDERS_KEY = 'ilera_awarded_founders_v1';
const LOCAL_READ_CHATS_KEY = 'ilera_read_chats_v1';

function readLocalReadChats() {
  try {
    const raw = localStorage.getItem(LOCAL_READ_CHATS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeLocalReadChats(mapObj) {
  try {
    localStorage.setItem(LOCAL_READ_CHATS_KEY, JSON.stringify(mapObj));
  } catch {
    // ignore storage errors
  }
}

function normalizeStatus(rawStatus) {
  if (!rawStatus) return 'Dostupno';
  const val = String(rawStatus).trim().toLowerCase();
  if (val === 'reserved' || val === 'rezervirano') return 'Rezervirano';
  if (val === 'sold' || val === 'prodano') return 'Prodano';
  return 'Dostupno';
}

function normalizeExtraImages(rawExtra) {
  if (Array.isArray(rawExtra)) {
    return rawExtra.filter(Boolean);
  }
  if (typeof rawExtra === 'string' && rawExtra.trim()) {
    try {
      const parsed = JSON.parse(rawExtra);
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function countUserListings(userId, productList) {
  if (!userId || !Array.isArray(productList)) return 0;
  return productList.filter(item => item.seller_id === userId).length;
}

function readAwardedFounders() {
  try {
    const raw = localStorage.getItem(LOCAL_FOUNDERS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, FOUNDER_MAX_COUNT) : [];
  } catch {
    return [];
  }
}

function writeAwardedFounders(ids) {
  try {
    localStorage.setItem(LOCAL_FOUNDERS_KEY, JSON.stringify(ids.slice(0, FOUNDER_MAX_COUNT)));
  } catch {
    // ignore storage quota errors
  }
}

function computeFounderIds(productList, existingIds = []) {
  const ordered = Array.from(new Set(existingIds.filter(Boolean).slice(0, FOUNDER_MAX_COUNT)));
  if (!Array.isArray(productList) || productList.length === 0) {
    return ordered;
  }

  const chronological = [...productList].sort((a, b) => {
    if (!a.created_at && !b.created_at) return 0;
    if (!a.created_at) return -1;
    if (!b.created_at) return 1;
    return new Date(a.created_at) - new Date(b.created_at);
  });

  const runningCounts = new Map();
  for (const item of chronological) {
    const sellerId = item.seller_id;
    if (!sellerId) continue;
    const nextCount = (runningCounts.get(sellerId) || 0) + 1;
    runningCounts.set(sellerId, nextCount);

    if (
      nextCount >= FOUNDER_MIN_LISTINGS &&
      !ordered.includes(sellerId) &&
      ordered.length < FOUNDER_MAX_COUNT
    ) {
      ordered.push(sellerId);
    }
  }

  return ordered;
}

async function compressImageFile(file, { maxDimension = 1400, quality = 0.82 } = {}) {
  if (!file || !file.type?.startsWith('image/')) return file;
  if (file.type === 'image/gif' || file.type === 'image/svg+xml') return file;

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;

      if (width > maxDimension || height > maxDimension) {
        if (width >= height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^/.]+$/, '');
          const compressedFile = new File([blob], `${baseName}.jpg`, {
            type: 'image/jpeg',
            lastModified: Date.now()
          });
          resolve(compressedFile);
        },
        'image/jpeg',
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

function readLocalFavorites() {
  try {
    const raw = localStorage.getItem(LOCAL_FAVORITES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalFavorites(ids) {
  try {
    localStorage.setItem(LOCAL_FAVORITES_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage quota errors
  }
}

function readLocalGridSize() {
  try {
    const raw = localStorage.getItem(LOCAL_GRID_SIZE_KEY);
    if (raw === 'compact' || raw === 'medium' || raw === 'large') return raw;
    return 'medium';
  } catch {
    return 'medium';
  }
}

function writeLocalGridSize(sizeMode) {
  try {
    localStorage.setItem(LOCAL_GRID_SIZE_KEY, sizeMode);
  } catch {
    // ignore storage quota errors
  }
}

function isImageMessage(content) {
  return typeof content === 'string' && content.startsWith(CHAT_IMAGE_PREFIX);
}

function getImageMessageUrl(content) {
  if (!isImageMessage(content)) return '';
  return content.slice(CHAT_IMAGE_PREFIX.length).trim();
}

function getOfferAmount(content) {
  if (typeof content !== 'string' || !content.startsWith(CHAT_OFFER_PREFIX)) return null;
  const raw = content.slice(CHAT_OFFER_PREFIX.length).trim();
  const num = parseFloat(raw);
  return Number.isNaN(num) || num <= 0 ? null : num;
}

function formatPreviewMessage(content) {
  if (isImageMessage(content)) return '📷 Fotografija';
  const offer = getOfferAmount(content);
  if (offer !== null) return `🏷️ Ponuda: ${offer} KM`;
  return content;
}

function FounderBadge({ founderNumber, compact = false }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium bg-gradient-to-r from-[#F9F3E6] to-[#F1E4C8] text-[#8C6832] border border-[#C9A45C] shadow-xs ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs'
      }`}
      title="Jedan od prvih 50 prodavača na ILERA platformi (3+ objavljena proizvoda)"
    >
      <Award className={compact ? 'w-3 h-3 text-[#B68B40]' : 'w-3.5 h-3.5 text-[#B68B40]'} />
      <span>Osnivač{founderNumber ? ` #${founderNumber}` : ''}</span>
    </span>
  );
}

function Avatar({ url, name, size = 'md' }) {
  const sizes = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-20 h-20 text-xl'
  };
  const initials = (name || 'I')
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  if (url) {
    return (
      <img
        src={url}
        alt={name || 'Profil'}
        className={`${sizes[size]} rounded-full object-cover border border-[#E2D9CC] shrink-0 bg-[#F5F2EB]`}
      />
    );
  }

  return (
    <div
      className={`${sizes[size]} rounded-full bg-[#EFE9E0] border border-[#D6CFC5] text-[#8C6D46] font-serif font-semibold flex items-center justify-center shrink-0`}
    >
      {initials}
    </div>
  );
}

function getProductImages(product) {
  if (!product) return [];
  const extras = normalizeExtraImages(product.extra_images);
  const list = [product.image_url, ...extras];
  return Array.from(new Set(list.filter(Boolean)));
}

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [products, setProducts] = useState([]);
  const [publicProfiles, setPublicProfiles] = useState([]);
  const [awardedFounders, setAwardedFounders] = useState(() => readAwardedFounders());
  const [loading, setLoading] = useState(true);
  const [gridSize, setGridSize] = useState(() => readLocalGridSize());
  const [showScrollTop, setShowScrollTop] = useState(false);

  const [savingStatusId, setSavingStatusId] = useState(null);
  const [modalImageIndex, setModalImageIndex] = useState(0);

  const [searchedUsers, setSearchedUsers] = useState([]);
  const [searchingUsers, setSearchingUsers] = useState(false);

  const [view, setView] = useState('home');
  const [selectedCategory, setSelectedCategory] = useState('Sve');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewedUser, setViewedUser] = useState(null);

  const [showFilters, setShowFilters] = useState(false);
  const [sizeFilter, setSizeFilter] = useState('');
  const [conditionFilter, setConditionFilter] = useState('Sve');
  const [cityFilter, setCityFilter] = useState('');
  const [maxPriceFilter, setMaxPriceFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [hideSold, setHideSold] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState(null);
  const [favorites, setFavorites] = useState(() => readLocalFavorites());

  const [messages, setMessages] = useState([]);
  const [readChats, setReadChats] = useState(() => readLocalReadChats());
  const [activeChat, setActiveChat] = useState(null);
  const [newMessage, setNewMessage] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [uploadingChatImg, setUploadingChatImg] = useState(false);
  const [pendingChatImage, setPendingChatImage] = useState(null);
  const [showOfferBox, setShowOfferBox] = useState(false);
  const [offerPrice, setOfferPrice] = useState('');
  const messageInputRef = useRef(null);
  const chatImageInputRef = useRef(null);

  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [city, setCity] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [editingProfile, setEditingProfile] = useState(false);
  const [editFullName, setEditFullName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editAvatarFile, setEditAvatarFile] = useState(null);
  const [editAvatarPreview, setEditAvatarPreview] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  const [editingProduct, setEditingProduct] = useState(null);
  const [editProdTitle, setEditProdTitle] = useState('');
  const [editProdPrice, setEditProdPrice] = useState('');
  const [editProdCategory, setEditProdCategory] = useState('Žene');
  const [editProdSize, setEditProdSize] = useState('');
  const [editProdBrand, setEditProdBrand] = useState('');
  const [editProdCondition, setEditProdCondition] = useState('Vrlo dobro');
  const [editProdCity, setEditProdCity] = useState('');
  const [editProdDescription, setEditProdDescription] = useState('');
  const [savingProductEdit, setSavingProductEdit] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('Žene');
  const [size, setSize] = useState('');
  const [brand, setBrand] = useState('');
  const [condition, setCondition] = useState('Vrlo dobro');
  const [itemCity, setItemCity] = useState('');
  const [imageFiles, setImageFiles] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    writeLocalGridSize(gridSize);
  }, [gridSize]);

  useEffect(() => {
    function handleScroll() {
      setShowScrollTop(window.scrollY > 360);
    }
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  useEffect(() => {
    let active = true;

    async function initApp() {
      const { data: { session: initialSession } } = await supabase.auth.getSession();
      if (!active) return;
      setSession(initialSession);

      const loadedProfiles = await fetchPublicProfiles();
      if (!active) return;

      await fetchProducts(loadedProfiles, initialSession);
      if (!active) return;

      if (initialSession) {
        await Promise.all([
          fetchProfile(initialSession.user.id),
          fetchMessages(initialSession.user.id),
          fetchFavoritesFromDb(initialSession.user.id)
        ]);
      }
    }

    initApp();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (event === 'PASSWORD_RECOVERY') {
        setAuthMode('reset');
        setAuthError('');
        setAuthSuccess('Unesi svoju novu lozinku ispod.');
        setView('auth');
        return;
      }
      if (nextSession) {
        fetchProfile(nextSession.user.id);
        fetchMessages(nextSession.user.id);
        fetchFavoritesFromDb(nextSession.user.id);
        syncFoundersWithDb(products, nextSession);
      } else {
        setProfile(null);
        setMessages([]);
        setFavorites(readLocalFavorites());
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    setModalImageIndex(0);
  }, [selectedProduct]);

  useEffect(() => {
    return () => {
      if (pendingChatImage?.previewUrl) {
        URL.revokeObjectURL(pendingChatImage.previewUrl);
      }
    };
  }, [pendingChatImage]);

  useEffect(() => {
    return () => {
      imagePreviews.forEach(src => URL.revokeObjectURL(src));
    };
  }, [imagePreviews]);

  useEffect(() => {
    const trimmed = searchQuery.trim().replace(/^@+/, '');
    if (!trimmed) {
      setSearchedUsers([]);
      setSearchingUsers(false);
      return;
    }

    let cancelled = false;
    setSearchingUsers(true);

    const timer = setTimeout(async () => {
      const pattern = `%${trimmed}%`;
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, username, avatar_url, city, founder_number')
        .or(`full_name.ilike.${pattern},username.ilike.${pattern},city.ilike.${pattern}`)
        .limit(12);

      if (!cancelled) {
        if (!error && data) {
          setSearchedUsers(data);
        } else {
          setSearchedUsers([]);
        }
        setSearchingUsers(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  async function fetchFavoritesFromDb(userId) {
    const { data, error } = await supabase
      .from('favorites')
      .select('product_id')
      .eq('user_id', userId);

    if (!error && Array.isArray(data)) {
      const dbIds = data.map(row => row.product_id).filter(Boolean);
      const localIds = readLocalFavorites();
      const merged = Array.from(new Set([...dbIds, ...localIds]));
      setFavorites(merged);
      writeLocalFavorites(merged);
    }
  }

  async function syncFoundersWithDb(productList, activeSession = session) {
    const localExisting = readAwardedFounders();
    let dbOrdered = [];

    const { data: dbFounders, error } = await supabase
      .from('founders')
      .select('user_id, founder_number')
      .order('founder_number', { ascending: true })
      .limit(FOUNDER_MAX_COUNT);

    if (!error && Array.isArray(dbFounders)) {
      dbOrdered = dbFounders.map(row => row.user_id).filter(Boolean);
    }

    const baseOrdered = dbOrdered.length > 0 ? dbOrdered : localExisting;
    const computed = computeFounderIds(productList, baseOrdered);

    setAwardedFounders(computed);
    writeAwardedFounders(computed);

    const currentUserId = activeSession?.user?.id;
    if (!error && currentUserId && computed.includes(currentUserId) && !dbOrdered.includes(currentUserId)) {
      const rank = computed.indexOf(currentUserId) + 1;
      await supabase
        .from('founders')
        .upsert({ user_id: currentUserId, founder_number: rank }, { onConflict: 'user_id' });
    }
  }

  async function fetchPublicProfiles() {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, city, founder_number');

    const list = !error && Array.isArray(data) ? data : [];
    setPublicProfiles(list);

    if (list.length > 0) {
      const profileById = new Map(list.map(pr => [pr.id, pr]));
      setProducts(prev =>
        prev.map(item => ({
          ...item,
          profiles: profileById.get(item.seller_id) || null
        }))
      );
    }
    return list;
  }

  async function fetchProfile(userId) {
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).single();
    if (data) {
      setProfile(data);
      setItemCity(data.city || '');
      setEditFullName(data.full_name || '');
      setEditUsername(data.username || '');
      setEditCity(data.city || '');
      setEditAvatarPreview(data.avatar_url || '');
    }
  }

  async function fetchProducts(profilesOverride = null, activeSession = session) {
    setLoading(true);
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });

    const sourceProfiles = profilesOverride || publicProfiles;
    if (!error && Array.isArray(data)) {
      const profileById = new Map(sourceProfiles.map(pr => [pr.id, pr]));
      const hydrated = data.map(item => ({
        ...item,
        status: normalizeStatus(item.status),
        extra_images: normalizeExtraImages(item.extra_images),
        profiles: profileById.get(item.seller_id) || null
      }));
      setProducts(hydrated);

      await syncFoundersWithDb(data, activeSession);

      const existingIds = new Set(data.map(p => p.id));
      setFavorites(prev => {
        const cleaned = prev.filter(id => existingIds.has(id));
        writeLocalFavorites(cleaned);
        return cleaned;
      });
    }
    setLoading(false);
  }

  function hasFounderBadge(userId, profileObj = null) {
    if (!userId) return false;
    if (awardedFounders.includes(userId)) return true;
    return Boolean(profileObj?.is_founder);
  }

  function getFounderRank(userId, profileObj = null) {
    const idx = awardedFounders.indexOf(userId);
    if (idx !== -1) return idx + 1;
    return profileObj?.founder_number || null;
  }

  async function fetchMessages(userId) {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`);

    if (!error && data) {
      const sorted = [...data].sort((a, b) => {
        if (!a.created_at || !b.created_at) return 0;
        return new Date(a.created_at) - new Date(b.created_at);
      });
      setMessages(sorted);
    }
  }

  function markChatAsRead(productId, otherUserId) {
    if (!otherUserId) return;
    const key = `${productId}_${otherUserId}`;
    setReadChats(prev => {
      const next = { ...prev, [key]: new Date().toISOString() };
      writeLocalReadChats(next);
      return next;
    });
  }

  function cleanUsername(val) {
    return val.toLowerCase().replace(/[^a-z0-9._]/g, '');
  }

  function resetFilters() {
    setSizeFilter('');
    setConditionFilter('Sve');
    setCityFilter('');
    setMaxPriceFilter('');
    setSortBy('newest');
    setHideSold(false);
    setSelectedCategory('Sve');
    setOnlyFavorites(false);
    setSearchQuery('');
  }

  function openPublicProfile(userObj) {
    if (!userObj?.id) return;
    if (session?.user?.id === userObj.id) {
      setEditingProfile(false);
      setProfileMsg('');
      setSelectedProduct(null);
      setView('profile');
      return;
    }
    const foundFull = publicProfiles.find(p => p.id === userObj.id);
    setViewedUser(foundFull || userObj);
    setSelectedProduct(null);
    setView('user-profile');
  }

  function getItemStatus(product) {
    if (!product) return 'Dostupno';
    return normalizeStatus(product.status);
  }

  async function handleStatusChange(productId, nextStatus) {
    if (!session) {
      openAuthView('login');
      return;
    }

    const normalizedNext = normalizeStatus(nextStatus);
    const previousProducts = products;
    setSavingStatusId(productId);

    setProducts(prev =>
      prev.map(p => (p.id === productId ? { ...p, status: normalizedNext } : p))
    );

    const { data, error } = await supabase
      .from('products')
      .update({ status: normalizedNext })
      .eq('id', productId)
      .eq('seller_id', session.user.id)
      .select()
      .single();

    if (error) {
      setProducts(previousProducts);
      alert('Greška pri spremanju statusa: ' + error.message);
    } else if (data) {
      const confirmedStatus = normalizeStatus(data.status || normalizedNext);
      setProducts(prev =>
        prev.map(p => (p.id === productId ? { ...p, ...data, status: confirmedStatus } : p))
      );
    }

    setSavingStatusId(null);
  }

  function startEditingProduct(item) {
    setEditingProduct(item);
    setEditProdTitle(item.title || '');
    setEditProdPrice(item.price != null ? String(item.price) : '');
    setEditProdCategory(item.category || 'Žene');
    setEditProdSize(item.size || '');
    setEditProdBrand(item.brand || '');
    setEditProdCondition(item.condition || 'Vrlo dobro');
    setEditProdCity(item.city || '');
    setEditProdDescription(item.description || '');
  }

  async function handleUpdateProduct(e) {
    e.preventDefault();
    if (!editingProduct || !session) return;
    setSavingProductEdit(true);

    try {
      const { error } = await supabase
        .from('products')
        .update({
          title: editProdTitle.trim(),
          price: parseFloat(editProdPrice),
          category: editProdCategory,
          size: editProdSize.trim(),
          brand: editProdBrand.trim(),
          condition: editProdCondition,
          city: editProdCity.trim() || 'BiH',
          description: editProdDescription.trim()
        })
        .eq('id', editingProduct.id)
        .eq('seller_id', session.user.id);

      if (error) throw error;

      setEditingProduct(null);
      await fetchProducts();
    } catch (err) {
      alert('Greška pri uređivanju oglasa: ' + err.message);
    } finally {
      setSavingProductEdit(false);
    }
  }

  const hasActiveFilters =
    sizeFilter.trim() !== '' ||
    conditionFilter !== 'Sve' ||
    cityFilter.trim() !== '' ||
    maxPriceFilter.trim() !== '' ||
    sortBy !== 'newest' ||
    hideSold ||
    onlyFavorites;

  async function uploadAvatarFile(userId, file) {
    const processed = await compressImageFile(file, { maxDimension: 600, quality: 0.84 });
    const fileExt = processed.name.split('.').pop();
    const fileName = `${userId}-${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(fileName, processed, { upsert: true });

    if (uploadError) throw uploadError;

    const { data: { publicUrl } } = supabase.storage
      .from('avatars')
      .getPublicUrl(fileName);

    return publicUrl;
  }

  function openAuthView(mode = 'login') {
    setAuthMode(mode);
    setAuthError('');
    setAuthSuccess('');
    setView('auth');
  }

  async function handleAuth(e) {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    setAuthLoading(true);

    if (authMode === 'signup') {
      if (password.length < 6) {
        setAuthError('Lozinka mora imati najmanje 6 znakova.');
        setAuthLoading(false);
        return;
      }

      const formattedUsername = cleanUsername(username);
      if (formattedUsername.length < 3) {
        setAuthError('Korisničko ime mora imati najmanje 3 znaka (slova, brojevi, točka ili donja crta).');
        setAuthLoading(false);
        return;
      }

      const { data: existingUser } = await supabase
        .from('profiles')
        .select('id')
        .eq('username', formattedUsername)
        .maybeSingle();

      if (existingUser) {
        setAuthError('To korisničko ime je već zauzeto. Odaberi neko drugo.');
        setAuthLoading(false);
        return;
      }

      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) {
        if (error.message.includes('already registered')) {
          setAuthError('Ovaj e-mail je već registriran. Pokušaj se prijaviti.');
        } else {
          setAuthError('Greška pri registraciji. Provjeri podatke i pokušaj ponovno.');
        }
      } else if (data.user) {
        let uploadedAvatarUrl = null;
        if (avatarFile) {
          try {
            uploadedAvatarUrl = await uploadAvatarFile(data.user.id, avatarFile);
          } catch (uploadErr) {
            console.error('Avatar upload greška:', uploadErr);
          }
        }

        await supabase.from('profiles').upsert({
          id: data.user.id,
          full_name: fullName || formattedUsername,
          username: formattedUsername,
          avatar_url: uploadedAvatarUrl,
          city: city || 'Bosna i Hercegovina'
        });

        setAvatarFile(null);
        setAvatarPreview('');
        await fetchProfile(data.user.id);
        const latestProfiles = await fetchPublicProfiles();
        await fetchProducts(latestProfiles);
        setView('home');
      }
    } else if (authMode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        if (error.message.includes('Invalid login credentials')) {
          setAuthError('Pogrešan e-mail ili lozinka. Pokušaj ponovno.');
        } else if (error.message.includes('Email not confirmed')) {
          setAuthError('E-mail adresa još nije potvrđena. Provjeri svoj Gmail.');
        } else {
          setAuthError('Pogrešan e-mail ili lozinka.');
        }
      } else {
        setView('home');
      }
    } else if (authMode === 'forgot') {
      if (!email) {
        setAuthError('Upiši svoju e-mail adresu.');
        setAuthLoading(false);
        return;
      }
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin
      });
      if (error) {
        setAuthError('Nije moguće poslati link na ovaj e-mail. Provjeri jesi li ga ispravno upisala.');
      } else {
        setAuthSuccess('Link za postavljanje nove lozinke je poslan na tvoj Gmail! Provjeri pristiglu poštu (i Spam).');
      }
    } else if (authMode === 'reset') {
      if (newPassword.length < 6) {
        setAuthError('Nova lozinka mora imati najmanje 6 znakova.');
        setAuthLoading(false);
        return;
      }
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setAuthError('Greška pri spremanju nove lozinke. Zatraži novi link i pokušaj ponovno.');
      } else {
        setNewPassword('');
        setAuthSuccess('Nova lozinka je uspješno postavljena!');
        setTimeout(() => {
          setAuthMode('login');
          setAuthSuccess('');
          setView('home');
        }, 1500);
      }
    }

    setAuthLoading(false);
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!session) return;
    setSavingProfile(true);
    setProfileMsg('');

    try {
      const formattedUsername = cleanUsername(editUsername);
      if (formattedUsername.length < 3) {
        setProfileMsg('Greška: Korisničko ime mora imati najmanje 3 znaka.');
        setSavingProfile(false);
        return;
      }

      const { data: existingUser } = await supabase
        .from('profiles')
        .select('id')
        .eq('username', formattedUsername)
        .neq('id', session.user.id)
        .maybeSingle();

      if (existingUser) {
        setProfileMsg('Greška: To korisničko ime je već zauzeto.');
        setSavingProfile(false);
        return;
      }

      let avatarUrl = profile?.avatar_url || null;
      if (editAvatarFile) {
        avatarUrl = await uploadAvatarFile(session.user.id, editAvatarFile);
      }

      const { error } = await supabase.from('profiles').upsert({
        id: session.user.id,
        full_name: editFullName || formattedUsername,
        username: formattedUsername,
        city: editCity || 'Bosna i Hercegovina',
        avatar_url: avatarUrl
      });

      if (error) throw error;

      setEditAvatarFile(null);
      await fetchProfile(session.user.id);
      const latestProfiles = await fetchPublicProfiles();
      await fetchProducts(latestProfiles);
      setEditingProfile(false);
      setProfileMsg('Profil je uspješno spremljen!');
    } catch (err) {
      setProfileMsg('Greška pri spremanju: ' + err.message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setView('home');
  }

  function handleImagesChange(e) {
    const files = Array.from(e.target.files || []).slice(0, 3);
    if (files.length > 0) {
      imagePreviews.forEach(src => URL.revokeObjectURL(src));
      setImageFiles(files);
      setImagePreviews(files.map(f => URL.createObjectURL(f)));
    }
  }

  async function handleCreateProduct(e) {
    e.preventDefault();
    if (!session) return openAuthView('login');
    if (!title || !price || imageFiles.length === 0) {
      alert('Molimo unesite naziv, cijenu i dodajte barem jednu fotografiju artikla.');
      return;
    }

    setUploading(true);
    try {
      const uploadedUrls = [];

      for (let i = 0; i < imageFiles.length; i++) {
        const processedFile = await compressImageFile(imageFiles[i], {
          maxDimension: 1400,
          quality: 0.82
        });
        const fileExt = processedFile.name.split('.').pop();
        const fileName = `${session.user.id}-${Date.now()}-${i}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('products')
          .upload(fileName, processedFile);

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('products')
          .getPublicUrl(fileName);

        uploadedUrls.push(publicUrl);
      }

      const { error: insertError } = await supabase
        .from('products')
        .insert({
          seller_id: session.user.id,
          title,
          description: description || '',
          price: parseFloat(price),
          category,
          subcategory: '',
          size: size || '',
          brand: brand || '',
          color: '',
          condition: condition || 'Vrlo dobro',
          status: 'Dostupno',
          city: itemCity || profile?.city || 'BiH',
          image_url: uploadedUrls[0],
          extra_images: uploadedUrls.slice(1)
        });

      if (insertError) throw insertError;

      imagePreviews.forEach(src => URL.revokeObjectURL(src));
      setTitle('');
      setDescription('');
      setPrice('');
      setSize('');
      setBrand('');
      setImageFiles([]);
      setImagePreviews([]);
      await fetchProducts();
      await fetchProfile(session.user.id);
      setView('home');
    } catch (err) {
      alert('Greška pri objavi oglasa: ' + err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteProduct(productId) {
    if (!window.confirm('Jesi li sigurna da želiš obrisati ovaj oglas?')) return;
    await supabase.from('products').delete().eq('id', productId);
    setFavorites(prev => {
      const next = prev.filter(id => id !== productId);
      writeLocalFavorites(next);
      return next;
    });
    await fetchProducts();
  }

  function startChatWithUser(targetUser, product = null) {
    if (!session) {
      setSelectedProduct(null);
      return openAuthView('login');
    }
    if (targetUser.id === session.user.id) {
      alert('Ovo je tvoj vlastiti profil!');
      return;
    }

    const fallbackProduct =
      product ||
      products.find(p => p.seller_id === targetUser.id) || {
        id: `user-${targetUser.id}`,
        title: `Upit za člana ${targetUser.username ? `@${targetUser.username}` : targetUser.full_name || 'ILERA'}`,
        price: ''
      };

    setActiveChat({
      product: fallbackProduct,
      otherUserId: targetUser.id,
      otherUserName: targetUser.username
        ? `@${targetUser.username}`
        : targetUser.full_name || 'ILERA član',
      otherUserAvatar: targetUser.avatar_url || null
    });
    markChatAsRead(fallbackProduct.id, targetUser.id);
    setShowOfferBox(false);
    setOfferPrice(fallbackProduct.price ? String(fallbackProduct.price) : '');
    setSelectedProduct(null);
    setView('messages');
    fetchMessages(session.user.id);
  }

  function startChatWithSeller(product) {
    if (!session) {
      setSelectedProduct(null);
      return openAuthView('login');
    }
    if (product.seller_id === session.user.id) {
      alert('Ovo je tvoj vlastiti oglas!');
      return;
    }
    startChatWithUser(
      {
        id: product.seller_id,
        full_name: product.profiles?.full_name,
        username: product.profiles?.username,
        avatar_url: product.profiles?.avatar_url
      },
      product
    );
  }

  function applyQuickReply(text) {
    setNewMessage(text);
    setTimeout(() => {
      messageInputRef.current?.focus();
    }, 20);
  }

  async function persistMessage(rawContent) {
    if (!activeChat || !session || !rawContent.trim()) return false;

    const isRealProductId =
      typeof activeChat.product?.id === 'number' ||
      (typeof activeChat.product?.id === 'string' && !activeChat.product.id.startsWith('user-'));

    const { data: inserted, error } = await supabase
      .from('messages')
      .insert({
        product_id: isRealProductId ? activeChat.product.id : null,
        sender_id: session.user.id,
        receiver_id: activeChat.otherUserId,
        content: rawContent.trim()
      })
      .select('*')
      .single();

    if (error) {
      alert('Greška pri slanju poruke: ' + error.message);
      return false;
    }

    if (inserted) {
      setMessages(prev => [...prev, inserted]);
    }
    await fetchMessages(session.user.id);
    markChatAsRead(activeChat.product?.id, activeChat.otherUserId);
    return true;
  }

  async function handleSendOffer(e) {
    e.preventDefault();
    const parsed = parseFloat(offerPrice);
    if (!activeChat || !session || Number.isNaN(parsed) || parsed <= 0) {
      alert('Unesi ispravan iznos ponude u KM.');
      return;
    }
    setSendingMsg(true);
    const ok = await persistMessage(`${CHAT_OFFER_PREFIX}${parsed}`);
    if (ok) {
      setShowOfferBox(false);
    }
    setSendingMsg(false);
  }

  function handleSelectChatImage(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (pendingChatImage?.previewUrl) {
      URL.revokeObjectURL(pendingChatImage.previewUrl);
    }
    setPendingChatImage({
      file,
      previewUrl: URL.createObjectURL(file)
    });
    setTimeout(() => {
      messageInputRef.current?.focus();
    }, 20);
  }

  function clearPendingChatImage() {
    if (pendingChatImage?.previewUrl) {
      URL.revokeObjectURL(pendingChatImage.previewUrl);
    }
    setPendingChatImage(null);
  }

  async function handleSendMessage(e) {
    e.preventDefault();
    if ((!newMessage.trim() && !pendingChatImage) || !activeChat || !session) return;

    setSendingMsg(true);
    try {
      if (pendingChatImage) {
        setUploadingChatImg(true);
        const processedFile = await compressImageFile(pendingChatImage.file, {
          maxDimension: 1200,
          quality: 0.82
        });
        const fileExt = processedFile.name.split('.').pop();
        const fileName = `chat-${session.user.id}-${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('products')
          .upload(fileName, processedFile);

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('products')
          .getPublicUrl(fileName);

        const imgOk = await persistMessage(`${CHAT_IMAGE_PREFIX}${publicUrl}`);
        if (imgOk) {
          clearPendingChatImage();
        }
      }

      if (newMessage.trim()) {
        const txtOk = await persistMessage(newMessage);
        if (txtOk) {
          setNewMessage('');
        }
      }
    } catch (err) {
      alert('Greška pri slanju poruke: ' + err.message);
    } finally {
      setUploadingChatImg(false);
      setSendingMsg(false);
    }
  }

  async function toggleFavorite(id) {
    const alreadySaved = favorites.includes(id);
    const nextFavorites = alreadySaved
      ? favorites.filter(item => item !== id)
      : [...favorites, id];

    setFavorites(nextFavorites);
    writeLocalFavorites(nextFavorites);

    if (session?.user?.id) {
      if (alreadySaved) {
        await supabase
          .from('favorites')
          .delete()
          .eq('user_id', session.user.id)
          .eq('product_id', id);
      } else {
        await supabase
          .from('favorites')
          .upsert({ user_id: session.user.id, product_id: id }, { onConflict: 'user_id,product_id' });
      }
    }
  }

  const normalizedQuery = searchQuery.trim().toLowerCase().replace(/^@+/, '');
  const normalizedSize = sizeFilter.trim().toLowerCase();
  const normalizedCity = cityFilter.trim().toLowerCase();
  const parsedMaxPrice = parseFloat(maxPriceFilter);

  const filteredProducts = products
    .filter(p => {
      if (onlyFavorites) {
        if (!favorites.includes(p.id)) return false;
      } else if (hideSold && getItemStatus(p) === 'Prodano') {
        return false;
      }

      const matchesCat = selectedCategory === 'Sve' || p.category === selectedCategory;
      if (!matchesCat) return false;

      if (conditionFilter !== 'Sve' && p.condition !== conditionFilter) return false;

      if (normalizedSize && !(p.size || '').toLowerCase().includes(normalizedSize)) return false;

      if (normalizedCity && !(p.city || '').toLowerCase().includes(normalizedCity)) return false;

      if (!Number.isNaN(parsedMaxPrice) && parsedMaxPrice > 0 && Number(p.price) > parsedMaxPrice) return false;

      if (!normalizedQuery) return true;
      return (
        p.title?.toLowerCase().includes(normalizedQuery) ||
        p.brand?.toLowerCase().includes(normalizedQuery) ||
        p.city?.toLowerCase().includes(normalizedQuery) ||
        p.profiles?.username?.toLowerCase().includes(normalizedQuery) ||
        p.profiles?.full_name?.toLowerCase().includes(normalizedQuery)
      );
    })
    .sort((a, b) => {
      if (sortBy === 'price_asc') return Number(a.price) - Number(b.price);
      if (sortBy === 'price_desc') return Number(b.price) - Number(a.price);
      return 0;
    });

  const gridConfig =
    gridSize === 'compact'
      ? {
          gridClass: 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-3.5',
          cardBodyClass: 'p-2.5',
          priceClass: 'text-xs sm:text-sm font-bold text-[#1C1917]',
          titleClass: 'text-[11px] sm:text-xs font-medium text-[#292524] line-clamp-1 mt-0.5',
          showFooterMeta: false
        }
      : gridSize === 'large'
      ? {
          gridClass: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8',
          cardBodyClass: 'p-5',
          priceClass: 'text-lg sm:text-xl font-bold text-[#1C1917]',
          titleClass: 'text-base font-serif font-medium text-[#292524] line-clamp-1 mt-1',
          showFooterMeta: true
        }
      : {
          gridClass: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6',
          cardBodyClass: 'p-3.5',
          priceClass: 'text-base font-bold text-[#1C1917]',
          titleClass: 'text-sm font-medium text-[#292524] line-clamp-1 mt-1',
          showFooterMeta: true
        };

  const myProducts = session ? products.filter(p => p.seller_id === session.user.id) : [];
  const myProfileIsFounder = session ? hasFounderBadge(session.user.id, profile) : false;
  const myFounderRank = session ? getFounderRank(session.user.id, profile) : null;

  const viewedUserProducts = viewedUser
    ? products.filter(p => p.seller_id === viewedUser.id)
    : [];
  const viewedUserIsFounder = viewedUser ? hasFounderBadge(viewedUser.id, viewedUser) : false;
  const viewedUserFounderRank = viewedUser ? getFounderRank(viewedUser.id, viewedUser) : null;

  const receivedMessagesCount = session
    ? messages.filter(m => {
        if (m.receiver_id !== session.user.id) return false;
        const productKey = m.product_id ? m.product_id : `user-${m.sender_id}`;
        const key = `${productKey}_${m.sender_id}`;
        const lastReadAt = readChats[key];
        if (!lastReadAt) return true;
        return new Date(m.created_at) > new Date(lastReadAt);
      }).length
    : 0;

  const conversations = [];
  if (session) {
    const profileMap = new Map(publicProfiles.map(pr => [pr.id, pr]));
    const productMap = new Map(products.map(pr => [pr.id, pr]));
    const map = new Map();

    messages.forEach(msg => {
      const otherUserId = msg.sender_id === session.user.id ? msg.receiver_id : msg.sender_id;
      if (!otherUserId) return;
      const otherProfile = profileMap.get(otherUserId);
      const linkedProduct = msg.product_id ? productMap.get(msg.product_id) : null;

      const productRef = linkedProduct || {
        id: `user-${otherUserId}`,
        title: 'Direktna poruka',
        price: ''
      };

      const key = `${productRef.id}_${otherUserId}`;
      map.set(key, {
        key,
        product: productRef,
        otherUserId,
        otherUserName: otherProfile?.username
          ? `@${otherProfile.username}`
          : otherProfile?.full_name || 'ILERA član',
        otherUserAvatar: otherProfile?.avatar_url || null,
        lastMessage: formatPreviewMessage(msg.content),
        lastTime: msg.created_at
      });
    });
    conversations.push(...Array.from(map.values()).reverse());
  }

  const activeThreadMessages = activeChat
    ? messages.filter(m => {
        const sameOtherUser = m.sender_id === activeChat.otherUserId || m.receiver_id === activeChat.otherUserId;
        if (!sameOtherUser) return false;
        const isDirectChat = typeof activeChat.product?.id === 'string' && activeChat.product.id.startsWith('user-');
        if (isDirectChat) return !m.product_id;
        return m.product_id === activeChat.product?.id;
      })
    : [];

  const modalImages = getProductImages(selectedProduct);
  const currentModalImage = modalImages[modalImageIndex] || selectedProduct?.image_url;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] font-sans pb-20 md:pb-0">
      {/* HEADER */}
      <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur border-b border-[#E7E2DA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
          <button
            onClick={() => {
              resetFilters();
              setViewedUser(null);
              setView('home');
            }}
            className="flex flex-col items-start text-left"
          >
            <span className="text-2xl sm:text-3xl font-serif tracking-[0.22em] font-semibold text-[#1C1917]">
              ILERA
            </span>
            <span className="text-[9px] tracking-[0.28em] text-[#78716C] uppercase">
              Discover. Sell. Relove.
            </span>
          </button>

          <div className="hidden md:flex flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-[#78716C] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (view !== 'home') setView('home');
              }}
              placeholder="Pretraži brendove, odjeću, korisnike..."
              className="w-full pl-11 pr-9 py-2.5 bg-white border border-[#E7E2DA] rounded-full text-sm focus:outline-none focus:border-[#1C1917]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#78716C] hover:text-[#1C1917]"
                title="Obriši pretragu"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => (session ? setView('sell') : openAuthView('login'))}
              className="flex items-center gap-2 bg-[#1C1917] text-white px-4 sm:px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium hover:bg-[#332E2A] transition"
            >
              <Plus className="w-4 h-4" />
              <span>Prodaj odmah</span>
            </button>

            {session ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { fetchMessages(session.user.id); setView('messages'); }}
                  className={`p-2.5 rounded-full border transition relative ${
                    view === 'messages'
                      ? 'bg-[#1C1917] text-white border-[#1C1917]'
                      : 'bg-white border-[#E7E2DA] hover:border-[#1C1917]'
                  }`}
                  title="Poruke"
                >
                  <MessageCircle className="w-4 h-4" />
                  {receivedMessagesCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#8C6832] text-white text-[10px] font-semibold flex items-center justify-center">
                      {receivedMessagesCount > 99 ? '99+' : receivedMessagesCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => { setEditingProfile(false); setProfileMsg(''); setView('profile'); }}
                  className={`rounded-full border transition flex items-center gap-2 ${
                    profile?.avatar_url ? 'p-0.5 pr-3' : 'p-2.5'
                  } ${
                    view === 'profile'
                      ? 'bg-[#1C1917] text-white border-[#1C1917]'
                      : 'bg-white border-[#E7E2DA] hover:border-[#1C1917]'
                  }`}
                  title="Moj profil"
                >
                  {profile?.avatar_url ? (
                    <>
                      <Avatar url={profile.avatar_url} name={profile.full_name} size="sm" />
                      <span className="hidden sm:inline text-xs font-medium">
                        {profile.username ? `@${profile.username}` : 'Profil'}
                      </span>
                    </>
                  ) : (
                    <User className="w-4 h-4" />
                  )}
                </button>
                <button
                  onClick={handleLogout}
                  className="p-2.5 rounded-full bg-white border border-[#E7E2DA] text-[#78716C] hover:text-red-600 transition"
                  title="Odjava"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => openAuthView('login')}
                className="px-4 py-2.5 rounded-full bg-white border border-[#E7E2DA] text-xs sm:text-sm font-medium hover:border-[#1C1917] transition"
              >
                Prijava
              </button>
            )}
          </div>
        </div>

        {/* MOBILE SEARCH */}
        <div className="md:hidden px-4 pb-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (view !== 'home') setView('home');
              }}
              placeholder="Pretraži artikle, brendove, korisnike..."
              className="w-full pl-10 pr-9 py-2 bg-white border border-[#E7E2DA] rounded-full text-sm focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#78716C] hover:text-[#1C1917]"
                title="Obriši pretragu"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* CATEGORIES + FILTER TOGGLE */}
        <div className="border-t border-[#EFECE6] bg-white/60">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-3 py-2.5">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => { setSelectedCategory(cat); setView('home'); }}
                  className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ${
                    selectedCategory === cat && view === 'home' && !onlyFavorites
                      ? 'bg-[#1C1917] text-white'
                      : 'text-[#57534E] hover:bg-[#EFECE6]'
                  }`}
                >
                  {cat}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setOnlyFavorites(prev => !prev);
                  setView('home');
                }}
                className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition inline-flex items-center gap-1.5 ${
                  onlyFavorites && view === 'home'
                    ? 'bg-[#1C1917] text-white'
                    : 'text-[#57534E] hover:bg-[#EFECE6]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-red-400 text-red-400' : ''}`} />
                <span>Spašeno ({favorites.length})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setView('home');
                setShowFilters(prev => !prev);
              }}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition ${
                showFilters || hasActiveFilters
                  ? 'bg-[#EFE9E0] border-[#8C6D46] text-[#1C1917]'
                  : 'bg-white border-[#E7E2DA] text-[#57534E] hover:border-[#1C1917]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filteri</span>
              {hasActiveFilters && <span className="w-2 h-2 rounded-full bg-[#8C6832]" />}
            </button>
          </div>

          {showFilters && view === 'home' && (
            <div className="border-t border-[#EFECE6] bg-[#FAF8F5]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-medium text-[#57534E] mb-1">Sortiranje</label>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E7E2DA] text-xs"
                  >
                    {SORT_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#57534E] mb-1">Veličina</label>
                  <input
                    type="text"
                    value={sizeFilter}
                    onChange={(e) => setSizeFilter(e.target.value)}
                    placeholder="npr. S, M, 38"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E7E2DA] text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#57534E] mb-1">Stanje</label>
                  <select
                    value={conditionFilter}
                    onChange={(e) => setConditionFilter(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E7E2DA] text-xs"
                  >
                    <option value="Sve">Sva stanja</option>
                    {CONDITIONS.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#57534E] mb-1">Grad</label>
                  <input
                    type="text"
                    value={cityFilter}
                    onChange={(e) => setCityFilter(e.target.value)}
                    placeholder="npr. Livno, Sarajevo"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E7E2DA] text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#57534E] mb-1">Maks. cijena (KM)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={maxPriceFilter}
                    onChange={(e) => setMaxPriceFilter(e.target.value)}
                    placeholder="npr. 50"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E7E2DA] text-xs"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#57534E] cursor-pointer py-2">
                    <input
                      type="checkbox"
                      checked={hideSold}
                      onChange={(e) => setHideSold(e.target.checked)}
                      className="rounded border-[#D6CFC5]"
                    />
                    <span>Sakrij prodano</span>
                  </label>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="px-3 py-2 rounded-xl border border-[#E7E2DA] bg-white text-xs text-[#57534E] hover:text-[#1C1917]"
                      title="Očisti filtere"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {view === 'home' && (
          <>
            {!normalizedQuery && !hasActiveFilters && (
              <div className="rounded-3xl bg-[#EFE9E0] p-6 sm:p-10 mb-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border border-[#E2D9CC]">
                <div className="max-w-xl">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 text-[11px] font-medium tracking-wider uppercase text-[#57534E] mb-4">
                    <Sparkles className="w-3.5 h-3.5 text-[#8C6D46]" />
                    <span>Prvi moderni fashion marketplace u BiH</span>
                  </div>
                  <h1 className="text-3xl sm:text-4xl font-serif font-medium text-[#1C1917] leading-tight mb-3">
                    Daj svojoj odjeći novi život. Zaradi bez provizije.
                  </h1>
                  <p className="text-sm sm:text-base text-[#57534E] mb-6">
                    Objavi artikle iz svog ormara u manje od 60 sekundi i dogovori prodaju sigurno putem poruka na stranici — bez dijeljenja broja mobitela.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      onClick={() => (session ? setView('sell') : openAuthView('login'))}
                      className="inline-flex items-center gap-2 bg-[#1C1917] text-white px-6 py-3 rounded-full text-sm font-medium hover:bg-[#332E2A] transition"
                    >
                      <span>Objavi prvi oglas</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F9F3E6] border border-[#C9A45C] text-xs font-medium text-[#8C6832]">
                      <Award className="w-3.5 h-3.5 text-[#B68B40]" />
                      <span>Prvih 50 prodavača (3+ proizvoda) dobiva trajan zlatni bedž osnivača</span>
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 w-full md:w-auto text-xs">
                  <div className="bg-white/90 p-4 rounded-2xl border border-[#E7E2DA]">
                    <ShieldCheck className="w-5 h-5 text-[#8C6D46] mb-2" />
                    <p className="font-semibold text-[#1C1917]">100% privatnost</p>
                    <p className="text-[#78716C] mt-0.5">Dopisivanje unutar stranice bez otkrivanja broja.</p>
                  </div>
                  <div className="bg-white/90 p-4 rounded-2xl border border-[#E7E2DA]">
                    <ShoppingBag className="w-5 h-5 text-[#8C6D46] mb-2" />
                    <p className="font-semibold text-[#1C1917]">0% provizije</p>
                    <p className="text-[#78716C] mt-0.5">Sav iznos od prodaje ostaje tebi.</p>
                  </div>
                </div>
              </div>
            )}

            {/* REZULTATI KORISNIKA KOD PRETRAGE */}
            {normalizedQuery && (
              <section className="mb-10">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#8C6D46]" />
                    <h2 className="text-xl font-serif font-medium">Korisnici</h2>
                  </div>
                  <span className="text-xs text-[#78716C]">
                    {searchingUsers ? 'Traženje...' : `${searchedUsers.length} pronađeno`}
                  </span>
                </div>

                {searchingUsers ? (
                  <div className="bg-white rounded-2xl border border-[#E7E2DA] p-6 text-center text-xs text-[#78716C]">
                    Pretražujem korisnike...
                  </div>
                ) : searchedUsers.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-[#E7E2DA] p-6 text-center text-xs text-[#78716C]">
                    Nema korisnika koji odgovaraju upitu &ldquo;{searchQuery.trim()}&rdquo;.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {searchedUsers.map((u) => {
                      const userProductsCount = countUserListings(u.id, products);
                      const showUserFounder = hasFounderBadge(u.id, u);
                      const userFounderRank = getFounderRank(u.id, u);
                      const isMe = session?.user?.id === u.id;
                      return (
                        <div
                          key={u.id}
                          className="bg-white p-4 rounded-2xl border border-[#E7E2DA] flex items-center justify-between gap-3"
                        >
                          <button
                            type="button"
                            onClick={() => openPublicProfile(u)}
                            className="flex items-center gap-3 min-w-0 text-left hover:opacity-80 transition flex-1"
                          >
                            <Avatar
                              url={u.avatar_url}
                              name={u.full_name || u.username}
                              size="md"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="text-sm font-semibold text-[#1C1917] truncate">
                                  {u.full_name || (u.username ? `@${u.username}` : 'ILERA član')}
                                </p>
                                {showUserFounder && <FounderBadge founderNumber={userFounderRank} compact />}
                              </div>
                              {u.username && (
                                <p className="text-xs font-medium text-[#8C6D46] truncate">@{u.username}</p>
                              )}
                              <p className="text-[11px] text-[#78716C] truncate mt-0.5">
                                {u.city || 'BiH'} • {userProductsCount} {userProductsCount === 1 ? 'oglas' : 'oglasa'}
                              </p>
                            </div>
                          </button>

                          {!isMe && (
                            <button
                              type="button"
                              onClick={() => startChatWithUser(u)}
                              className="shrink-0 px-3.5 py-2 rounded-full bg-[#FAF8F5] border border-[#E7E2DA] text-xs font-medium text-[#1C1917] hover:border-[#1C1917] transition flex items-center gap-1.5"
                              title="Pošalji poruku"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>Poruka</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <div className="flex items-center gap-3">
                <h2 className="text-xl font-serif font-medium">
                  {onlyFavorites
                    ? 'Spašeni artikli'
                    : normalizedQuery
                    ? `Oglasi za "${searchQuery.trim()}"`
                    : selectedCategory === 'Sve'
                    ? 'Najnoviji oglasi'
                    : selectedCategory}
                </h2>
                <span className="text-xs text-[#78716C]">{filteredProducts.length} artikala</span>
              </div>

              {/* ZARA-STYLE VIEW SWITCHER: MALO / SREDNJE / VELIKO */}
              <div
                className="inline-flex items-center rounded-full bg-white border border-[#E7E2DA] p-0.5"
                role="group"
                aria-label="Veličina prikaza artikala"
              >
                {GRID_SIZE_OPTIONS.map((opt) => {
                  const active = gridSize === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setGridSize(opt.value)}
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium transition ${
                        active
                          ? 'bg-[#1C1917] text-white'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {opt.value === 'compact' && <LayoutGrid className="w-3 h-3" />}
                      {opt.value === 'medium' && <Columns3 className="w-3 h-3" />}
                      {opt.value === 'large' && <Columns2 className="w-3 h-3" />}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {loading ? (
              <div className="text-center py-20 text-[#78716C]">Učitavanje artikala...</div>
            ) : filteredProducts.length === 0 ? (
              <div className="text-center py-20 bg-white rounded-3xl border border-[#E7E2DA]">
                <ShoppingBag className="w-10 h-10 text-[#A8A29E] mx-auto mb-3" />
                <p className="text-base font-medium text-[#1C1917]">
                  {onlyFavorites
                    ? 'Još nemaš spašenih artikala'
                    : normalizedQuery || hasActiveFilters
                    ? 'Nema pronađenih oglasa za odabrane kriterije'
                    : 'Još nema oglasa u ovoj kategoriji'}
                </p>
                <p className="text-sm text-[#78716C] mt-1 mb-5">
                  {onlyFavorites
                    ? 'Klikni srce na bilo kojem artiklu da ga sačuvaš za kasnije.'
                    : normalizedQuery || hasActiveFilters
                    ? 'Probaj promijeniti ili poništiti filtere ili pogledaj pronađene korisnike iznad.'
                    : 'Budi prva koja će objaviti artikal na ILERA platformi!'}
                </p>
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="bg-[#1C1917] text-white px-5 py-2.5 rounded-full text-sm font-medium"
                  >
                    Poništi filtere
                  </button>
                ) : !normalizedQuery && (
                  <button
                    onClick={() => (session ? setView('sell') : openAuthView('login'))}
                    className="bg-[#1C1917] text-white px-5 py-2.5 rounded-full text-sm font-medium"
                  >
                    + Dodaj oglas
                  </button>
                )}
              </div>
            ) : (
              <div className={`grid ${gridConfig.gridClass}`}>
                {filteredProducts.map((item) => {
                  const itemStatus = getItemStatus(item);
                  const showFounder = hasFounderBadge(item.seller_id, item.profiles);
                  const founderRank = getFounderRank(item.seller_id, item.profiles);
                  const allImgs = getProductImages(item);
                  return (
                    <div
                      key={item.id}
                      className="group bg-white rounded-2xl overflow-hidden border border-[#E7E2DA] hover:shadow-md transition flex flex-col"
                    >
                      <div
                        onClick={() => setSelectedProduct(item)}
                        className="relative aspect-[3/4] bg-[#F5F2EB] cursor-pointer overflow-hidden"
                      >
                        <img
                          src={item.image_url}
                          alt={item.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                        />
                        {showFounder && gridSize !== 'compact' && (
                          <div className="absolute top-3 left-3">
                            <FounderBadge founderNumber={founderRank} compact />
                          </div>
                        )}
                        {itemStatus !== 'Dostupno' && (
                          <span
                            className={`absolute ${
                              showFounder && gridSize !== 'compact' ? 'top-11' : 'top-2.5'
                            } left-2.5 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              itemStatus === 'Prodano'
                                ? 'bg-red-600 text-white'
                                : 'bg-amber-100 text-amber-900 border border-amber-300'
                            }`}
                          >
                            {itemStatus}
                          </span>
                        )}
                        <button
                          onClick={(e) => { e.stopPropagation(); toggleFavorite(item.id); }}
                          className={`absolute ${
                            gridSize === 'compact' ? 'top-2 right-2 p-1.5' : 'top-3 right-3 p-2'
                          } rounded-full bg-white/90 backdrop-blur text-[#1C1917] hover:scale-110 transition`}
                        >
                          <Heart className={`${gridSize === 'compact' ? 'w-3.5 h-3.5' : 'w-4 h-4'} ${favorites.includes(item.id) ? 'fill-red-500 text-red-500' : ''}`} />
                        </button>
                        {allImgs.length > 1 && gridSize !== 'compact' && (
                          <span className="absolute bottom-3 right-3 px-2 py-0.5 rounded-md bg-black/65 text-white text-[10px] font-medium">
                            {allImgs.length} slike
                          </span>
                        )}
                        {item.size && gridSize !== 'compact' && (
                          <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-white/90 text-[11px] font-medium">
                            Veličina: {item.size}
                          </span>
                        )}
                      </div>
                      <div className={`${gridConfig.cardBodyClass} flex-1 flex flex-col justify-between`}>
                        <div onClick={() => setSelectedProduct(item)} className="cursor-pointer">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className={gridConfig.priceClass}>{item.price} KM</span>
                            {item.brand && gridSize !== 'compact' && (
                              <span className="text-[11px] text-[#78716C] uppercase truncate">{item.brand}</span>
                            )}
                          </div>
                          <h3 className={gridConfig.titleClass}>{item.title}</h3>
                        </div>
                        {gridConfig.showFooterMeta && (
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#78716C] mt-3 pt-2.5 border-t border-[#F5F2EB]">
                            <button
                              type="button"
                              onClick={() =>
                                openPublicProfile({
                                  id: item.seller_id,
                                  full_name: item.profiles?.full_name,
                                  username: item.profiles?.username,
                                  avatar_url: item.profiles?.avatar_url,
                                  city: item.profiles?.city || item.city,
                                  founder_number: item.profiles?.founder_number
                                })
                              }
                              className="flex items-center gap-1.5 min-w-0 text-left hover:text-[#1C1917] transition"
                            >
                              <Avatar
                                url={item.profiles?.avatar_url}
                                name={item.profiles?.username || item.profiles?.full_name}
                                size="sm"
                              />
                              <span className="truncate font-medium text-[#57534E]">
                                {item.profiles?.username ? `@${item.profiles.username}` : item.profiles?.full_name || 'Član'}
                              </span>
                            </button>
                            <span className="shrink-0">{item.city || 'BiH'}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* PUBLIC USER PROFILE VIEW */}
        {view === 'user-profile' && viewedUser && (
          <div className="max-w-5xl mx-auto">
            <button
              type="button"
              onClick={() => setView('home')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] mb-5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Natrag na oglase</span>
            </button>

            <div className="bg-white p-6 rounded-3xl border border-[#E7E2DA] mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Avatar
                  url={viewedUser.avatar_url}
                  name={viewedUser.full_name || viewedUser.username}
                  size="lg"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-2xl font-serif font-medium">
                      {viewedUser.full_name || (viewedUser.username ? `@${viewedUser.username}` : 'ILERA član')}
                    </h2>
                    {viewedUserIsFounder && <FounderBadge founderNumber={viewedUserFounderRank} />}
                  </div>
                  {viewedUser.username && (
                    <p className="text-sm font-medium text-[#8C6D46] mt-0.5">@{viewedUser.username}</p>
                  )}
                  <p className="text-sm text-[#78716C] flex items-center gap-1 mt-1">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{viewedUser.city || 'Bosna i Hercegovina'}</span>
                  </p>
                </div>
              </div>

              {session?.user?.id !== viewedUser.id && (
                <button
                  type="button"
                  onClick={() => startChatWithUser(viewedUser)}
                  className="self-start sm:self-center inline-flex items-center gap-2 bg-[#1C1917] text-white px-5 py-2.5 rounded-full text-sm font-medium hover:bg-[#332E2A] transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Pošalji poruku</span>
                </button>
              )}
            </div>

            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-serif font-medium">Objavljeni oglasi</h3>
              <span className="text-xs text-[#78716C]">{viewedUserProducts.length} artikala</span>
            </div>

            {viewedUserProducts.length === 0 ? (
              <div className="bg-white rounded-3xl border border-[#E7E2DA] p-10 text-center text-sm text-[#78716C]">
                Ovaj korisnik još nema objavljenih oglasa.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {viewedUserProducts.map((item) => {
                  const itemStatus = getItemStatus(item);
                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelectedProduct(item)}
                      className="group bg-white rounded-2xl overflow-hidden border border-[#E7E2DA] hover:shadow-md transition cursor-pointer"
                    >
                      <div className="relative aspect-[3/4] bg-[#F5F2EB] overflow-hidden">
                        <img
                          src={item.image_url}
                          alt={item.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                        />
                        {itemStatus !== 'Dostupno' && (
                          <span
                            className={`absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                              itemStatus === 'Prodano'
                                ? 'bg-red-600 text-white'
                                : 'bg-amber-100 text-amber-900 border border-amber-300'
                            }`}
                          >
                            {itemStatus}
                          </span>
                        )}
                        {item.size && (
                          <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-white/90 text-[11px] font-medium">
                            Veličina: {item.size}
                          </span>
                        )}
                      </div>
                      <div className="p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-base font-bold text-[#1C1917]">{item.price} KM</span>
                          {item.brand && <span className="text-[11px] text-[#78716C] uppercase truncate">{item.brand}</span>}
                        </div>
                        <h4 className="text-sm font-medium text-[#292524] line-clamp-1 mt-1">{item.title}</h4>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* MESSAGES VIEW */}
        {view === 'messages' && session && (
          <div className="max-w-5xl mx-auto bg-white rounded-3xl border border-[#E7E2DA] overflow-hidden grid grid-cols-1 md:grid-cols-3 min-h-[520px]">
            <div className="border-r border-[#EFECE6] flex flex-col">
              <div className="p-5 border-b border-[#EFECE6] flex items-center justify-between">
                <h2 className="text-lg font-serif font-medium">Poruke</h2>
                <button onClick={() => fetchMessages(session.user.id)} className="text-xs text-[#78716C] underline">
                  Osvježi
                </button>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-[#F5F2EB]">
                {conversations.length === 0 && !activeChat ? (
                  <div className="p-6 text-center text-xs text-[#78716C]">
                    Još nemaš poruka. Klikni na bilo koji oglas ili pronađi korisnika u tražilici i pošalji poruku!
                  </div>
                ) : (
                  conversations.map((conv) => (
                    <button
                      key={conv.key}
                      onClick={() => {
                        setActiveChat(conv);
                        markChatAsRead(conv.product?.id, conv.otherUserId);
                        setShowOfferBox(false);
                        setOfferPrice(conv.product?.price ? String(conv.product.price) : '');
                      }}
                      className={`w-full p-4 text-left flex items-center gap-3 hover:bg-[#FAF8F5] transition ${
                        activeChat?.product?.id === conv.product?.id && activeChat?.otherUserId === conv.otherUserId
                          ? 'bg-[#EFE9E0]/60'
                          : ''
                      }`}
                    >
                      <Avatar url={conv.otherUserAvatar} name={conv.otherUserName} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#1C1917] truncate">{conv.otherUserName}</p>
                        <p className="text-xs text-[#8C6D46] truncate">
                          {conv.product?.title}{conv.product?.price ? ` • ${conv.product.price} KM` : ''}
                        </p>
                        <p className="text-xs text-[#78716C] truncate mt-0.5">{conv.lastMessage}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="md:col-span-2 flex flex-col bg-[#FAF8F5]/50">
              {activeChat ? (
                <>
                  <div className="p-4 bg-white border-b border-[#EFECE6] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar url={activeChat.otherUserAvatar} name={activeChat.otherUserName} size="md" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{activeChat.otherUserName}</p>
                        <p className="text-xs text-[#78716C] truncate">
                          {activeChat.product?.price ? (
                            <>Artikal: <strong>{activeChat.product.title}</strong> ({activeChat.product.price} KM)</>
                          ) : (
                            activeChat.product?.title || 'Razgovor'
                          )}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowOfferBox(prev => !prev)}
                      className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F9F3E6] border border-[#C9A45C] text-xs font-medium text-[#8C6832] hover:bg-[#F1E4C8] transition"
                    >
                      <Tag className="w-3.5 h-3.5" />
                      <span>Ponudi cijenu</span>
                    </button>
                  </div>

                  {showOfferBox && (
                    <form
                      onSubmit={handleSendOffer}
                      className="px-4 py-3 bg-[#F9F3E6]/70 border-b border-[#E5D3AD] flex items-center gap-2"
                    >
                      <span className="text-xs font-medium text-[#8C6832] shrink-0">Tvoja ponuda (KM):</span>
                      <input
                        type="number"
                        min="0.5"
                        step="0.5"
                        required
                        value={offerPrice}
                        onChange={(e) => setOfferPrice(e.target.value)}
                        placeholder="npr. 25"
                        className="w-28 px-3 py-1.5 rounded-xl bg-white border border-[#C9A45C] text-xs font-semibold"
                      />
                      <button
                        type="submit"
                        disabled={sendingMsg}
                        className="px-4 py-1.5 rounded-full bg-[#1C1917] text-white text-xs font-medium hover:bg-[#332E2A] transition disabled:opacity-50"
                      >
                        Pošalji ponudu
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowOfferBox(false)}
                        className="ml-auto p-1 text-[#8C6832] hover:text-[#1C1917]"
                        title="Zatvori"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </form>
                  )}

                  <div className="flex-1 p-5 overflow-y-auto space-y-3 max-h-[340px]">
                    {activeThreadMessages.length === 0 ? (
                      <div className="text-center text-xs text-[#78716C] py-10">
                        Napiši prvu poruku za <strong>{activeChat.otherUserName}</strong>, priloži fotografiju, pošalji ponudu ili odaberi brzi upit ispod.
                      </div>
                    ) : (
                      activeThreadMessages.map((msg) => {
                        const isMine = msg.sender_id === session.user.id;
                        const imgUrl = getImageMessageUrl(msg.content);
                        const offerAmount = getOfferAmount(msg.content);
                        return (
                          <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                            {imgUrl ? (
                              <div
                                className={`max-w-[75%] p-1.5 rounded-2xl ${
                                  isMine
                                    ? 'bg-[#1C1917] rounded-br-sm'
                                    : 'bg-white border border-[#E7E2DA] rounded-bl-sm'
                                }`}
                              >
                                <a href={imgUrl} target="_blank" rel="noreferrer" title="Otvori punu sliku">
                                  <img
                                    src={imgUrl}
                                    alt="Poslana fotografija"
                                    className="max-h-60 w-auto rounded-xl object-cover"
                                  />
                                </a>
                              </div>
                            ) : offerAmount !== null ? (
                              <div
                                className={`max-w-[75%] px-4 py-3 rounded-2xl border ${
                                  isMine
                                    ? 'bg-[#F9F3E6] border-[#C9A45C] text-[#1C1917] rounded-br-sm'
                                    : 'bg-white border-[#C9A45C] text-[#1C1917] rounded-bl-sm'
                                }`}
                              >
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8C6832]">
                                  Ponuda za artikal
                                </p>
                                <p className="text-base font-bold text-[#1C1917] mt-0.5">{offerAmount} KM</p>
                              </div>
                            ) : (
                              <div
                                className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm ${
                                  isMine
                                    ? 'bg-[#1C1917] text-white rounded-br-sm'
                                    : 'bg-white border border-[#E7E2DA] text-[#1C1917] rounded-bl-sm'
                                }`}
                              >
                                {msg.content}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  {pendingChatImage && (
                    <div className="px-4 py-2.5 bg-white border-t border-[#EFECE6] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={pendingChatImage.previewUrl}
                          alt="Odabrana fotografija"
                          className="w-12 h-12 rounded-xl object-cover border border-[#E7E2DA]"
                        />
                        <span className="text-xs text-[#57534E] truncate">
                          Fotografija odabrana — klikni <strong>Pošalji</strong> za slanje.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={clearPendingChatImage}
                        className="p-1.5 rounded-full hover:bg-[#F5F2EB] text-[#78716C]"
                        title="Ukloni fotografiju"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <div className="px-4 pt-2.5 bg-white border-t border-[#EFECE6] flex flex-wrap gap-1.5">
                    {QUICK_REPLIES.map((reply) => (
                      <button
                        key={reply}
                        type="button"
                        onClick={() => applyQuickReply(reply)}
                        className="px-3 py-1 rounded-full bg-[#FAF8F5] border border-[#E7E2DA] text-[11px] text-[#57534E] hover:border-[#1C1917] hover:text-[#1C1917] transition"
                      >
                        {reply}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleSendMessage} className="p-4 pt-2.5 bg-white flex items-center gap-2">
                    <input
                      ref={chatImageInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleSelectChatImage}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingChatImg || sendingMsg}
                      onClick={() => chatImageInputRef.current?.click()}
                      className="p-2.5 rounded-full border border-[#E7E2DA] bg-[#FAF8F5] text-[#57534E] hover:border-[#1C1917] hover:text-[#1C1917] transition disabled:opacity-50"
                      title="Odaberi fotografiju"
                    >
                      <ImageIcon className="w-4 h-4" />
                    </button>
                    <input
                      ref={messageInputRef}
                      type="text"
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      placeholder={uploadingChatImg ? 'Slanje fotografije...' : 'Napiši poruku...'}
                      className="flex-1 px-4 py-2.5 rounded-full border border-[#E7E2DA] text-sm focus:outline-none focus:border-[#1C1917]"
                    />
                    <button
                      type="submit"
                      disabled={sendingMsg || uploadingChatImg}
                      className="bg-[#1C1917] text-white px-5 py-2.5 rounded-full text-sm font-medium hover:bg-[#332E2A] transition flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                      <span>Pošalji</span>
                    </button>
                  </form>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#78716C]">
                  <MessageCircle className="w-10 h-10 mb-2 text-[#A8A29E]" />
                  <p className="text-sm font-medium text-[#1C1917]">Odaberi razgovor s lijeve strane</p>
                  <p className="text-xs mt-1">Sva komunikacija ostaje sigurna unutar ILERA platforme.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SELL FORM */}
        {view === 'sell' && (
          <div className="max-w-2xl mx-auto bg-white p-6 sm:p-8 rounded-3xl border border-[#E7E2DA]">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-serif font-medium">Objavi novi artikal</h2>
              <button onClick={() => setView('home')} className="p-2 rounded-full hover:bg-[#F5F2EB]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="space-y-5">
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-[#57534E] mb-2">
                  Fotografije artikla (do 3) *
                </label>
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#D6CFC5] rounded-2xl p-6 cursor-pointer hover:border-[#1C1917] transition bg-[#FAF8F5]">
                  {imagePreviews.length > 0 ? (
                    <div className="grid grid-cols-3 gap-3 w-full">
                      {imagePreviews.map((src, idx) => (
                        <img key={idx} src={src} alt={`Pregled ${idx + 1}`} className="h-36 w-full object-cover rounded-xl" />
                      ))}
                    </div>
                  ) : (
                    <>
                      <Camera className="w-8 h-8 text-[#78716C] mb-2" />
                      <span className="text-sm font-medium">Klikni za odabir fotografija (1–3 slike)</span>
                      <span className="text-xs text-[#78716C] mt-1">JPG, PNG ili WEBP (automatski se optimiziraju)</span>
                    </>
                  )}
                  <input type="file" accept="image/*" multiple onChange={handleImagesChange} className="hidden" />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Naziv artikla *</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="npr. Zara laneni sako"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E7E2DA] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Cijena (KM) *</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="npr. 35"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E7E2DA] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Kategorija</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E7E2DA] text-sm bg-white"
                  >
                    {CATEGORIES.filter(c => c !== 'Sve').map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Veličina</label>
                  <input
                    type="text"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    placeholder="npr. S, 38, M"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E7E2DA] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Brend</label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="npr. Zara, Mango"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E7E2DA] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Stanje</label>
                  <select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E7E2DA] text-sm bg-white"
                  >
                    {CONDITIONS.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Grad</label>
                  <input
                    type="text"
                    value={itemCity}
                    onChange={(e) => setItemCity(e.target.value)}
                    placeholder="npr. Sarajevo, Mostar, Livno"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E7E2DA] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">Opis artikla</label>
                <textarea
                  rows="3"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Opiši materijal, dimenzije ili način slanja..."
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E7E2DA] text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={uploading}
                className="w-full bg-[#1C1917] text-white py-3.5 rounded-full text-sm font-medium hover:bg-[#332E2A] transition disabled:opacity-50"
              >
                {uploading ? 'Optimiziranje i objavljivanje...' : 'Objavi oglas na ILERA'}
              </button>
            </form>
          </div>
        )}

        {/* AUTH VIEW */}
        {view === 'auth' && (
          <div className="max-w-md mx-auto bg-white p-8 rounded-3xl border border-[#E7E2DA]">
            <h2 className="text-2xl font-serif font-medium text-center mb-2">
              {authMode === 'signup' && 'Kreiraj ILERA račun'}
              {authMode === 'login' && 'Dobrodošla natrag'}
              {authMode === 'forgot' && 'Zaboravljena lozinka'}
              {authMode === 'reset' && 'Postavi novu lozinku'}
            </h2>
            <p className="text-xs text-center text-[#78716C] mb-6">
              {authMode === 'signup' && 'Odaberi svoje korisničko ime i fotografiju profila.'}
              {authMode === 'login' && 'Prijavi se za objavu i kupovinu artikala.'}
              {authMode === 'forgot' && 'Upiši svoj e-mail i poslat ćemo ti link na Gmail za postavljanje nove lozinke.'}
              {authMode === 'reset' && 'Upiši novu lozinku koju želiš koristiti za svoj ILERA račun.'}
            </p>

            {authError && (
              <div className="p-3 mb-4 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs">
                {authError}
              </div>
            )}

            {authSuccess && (
              <div className="p-3 mb-4 rounded-xl bg-green-50 border border-green-200 text-green-700 text-xs">
                {authSuccess}
              </div>
            )}

            <form onSubmit={handleAuth} className="space-y-4">
              {authMode === 'signup' && (
                <>
                  <div className="flex flex-col items-center mb-2">
                    <label className="relative cursor-pointer group">
                      {avatarPreview ? (
                        <img
                          src={avatarPreview}
                          alt="Profilna slika"
                          className="w-20 h-20 rounded-full object-cover border-2 border-[#C9A45C]"
                        />
                      ) : (
                        <div className="w-20 h-20 rounded-full bg-[#FAF8F5] border-2 border-dashed border-[#D6CFC5] group-hover:border-[#1C1917] flex flex-col items-center justify-center transition">
                          <Camera className="w-5 h-5 text-[#78716C]" />
                          <span className="text-[10px] text-[#78716C] mt-1">Slika</span>
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files[0];
                          if (file) {
                            setAvatarFile(file);
                            setAvatarPreview(URL.createObjectURL(file));
                          }
                        }}
                        className="hidden"
                      />
                    </label>
                    <span className="text-[11px] text-[#78716C] mt-1.5">Dodaj profilnu fotografiju (opcionalno)</span>
                  </div>

                  <div className="relative">
                    <AtSign className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(cleanUsername(e.target.value))}
                      placeholder="Korisničko ime (npr. ana.sarajevo)"
                      className="w-full pl-9 pr-4 py-3 rounded-xl border border-[#E7E2DA] text-sm"
                    />
                  </div>

                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ime i prezime"
                    className="w-full px-4 py-3 rounded-xl border border-[#E7E2DA] text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Grad (npr. Livno, Sarajevo, Mostar)"
                    className="w-full px-4 py-3 rounded-xl border border-[#E7E2DA] text-sm"
                  />
                </>
              )}

              {(authMode === 'login' || authMode === 'signup' || authMode === 'forgot') && (
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="E-mail adresa (Gmail)"
                  className="w-full px-4 py-3 rounded-xl border border-[#E7E2DA] text-sm"
                />
              )}

              {(authMode === 'login' || authMode === 'signup') && (
                <div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Lozinka (min. 6 znakova)"
                    className="w-full px-4 py-3 rounded-xl border border-[#E7E2DA] text-sm"
                  />
                  {authMode === 'login' && (
                    <div className="flex justify-end mt-1.5">
                      <button
                        type="button"
                        onClick={() => openAuthView('forgot')}
                        className="text-xs text-[#78716C] hover:text-[#1C1917] underline"
                      >
                        Zaboravila si lozinku?
                      </button>
                    </div>
                  )}
                </div>
              )}

              {authMode === 'reset' && (
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nova lozinka (min. 6 znakova)"
                  className="w-full px-4 py-3 rounded-xl border border-[#E7E2DA] text-sm"
                />
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full bg-[#1C1917] text-white py-3 rounded-full text-sm font-medium hover:bg-[#332E2A] transition disabled:opacity-50"
              >
                {authLoading
                  ? 'Učitavanje...'
                  : authMode === 'signup'
                  ? 'Registriraj se'
                  : authMode === 'login'
                  ? 'Prijavi se'
                  : authMode === 'forgot'
                  ? 'Pošalji link na Gmail'
                  : 'Spremi novu lozinku'}
              </button>
            </form>

            {authMode === 'login' && (
              <button
                onClick={() => openAuthView('signup')}
                className="w-full text-center text-xs text-[#57534E] mt-5 underline"
              >
                Nemaš račun? Registriraj se besplatno
              </button>
            )}

            {authMode === 'signup' && (
              <button
                onClick={() => openAuthView('login')}
                className="w-full text-center text-xs text-[#57534E] mt-5 underline"
              >
                Već imaš račun? Prijavi se
              </button>
            )}

            {authMode === 'forgot' && (
              <button
                onClick={() => openAuthView('login')}
                className="w-full text-center text-xs text-[#57534E] mt-5 underline"
              >
                ← Natrag na prijavu
              </button>
            )}
          </div>
        )}

        {/* PROFILE VIEW */}
        {view === 'profile' && session && (
          <div className="max-w-4xl mx-auto">
            {profileMsg && (
              <div
                className={`p-3 mb-4 rounded-2xl text-xs border ${
                  profileMsg.startsWith('Greška')
                    ? 'bg-red-50 border-red-200 text-red-600'
                    : 'bg-green-50 border-green-200 text-green-700'
                }`}
              >
                {profileMsg}
              </div>
            )}

            <div className="bg-white p-6 rounded-3xl border border-[#E7E2DA] mb-8">
              {!editingProfile ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <Avatar
                      url={profile?.avatar_url}
                      name={profile?.full_name || session.user.email}
                      size="lg"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="text-2xl font-serif font-medium">
                          {profile?.full_name || session.user.email}
                        </h2>
                        {myProfileIsFounder && <FounderBadge founderNumber={myFounderRank} />}
                      </div>
                      {profile?.username && (
                        <p className="text-sm font-medium text-[#8C6D46] mt-0.5">@{profile.username}</p>
                      )}
                      <p className="text-sm text-[#78716C] flex items-center gap-1 mt-1">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{profile?.city || 'Bosna i Hercegovina'}</span>
                      </p>
                      {!myProfileIsFounder && (
                        <div className="mt-3 bg-[#F9F3E6] border border-[#E5D3AD] rounded-xl px-3.5 py-2 max-w-md">
                          <div className="flex items-center justify-between text-xs text-[#8C6832] mb-1.5">
                            <span>Napredak do zlatnog bedža osnivača</span>
                            <strong>{Math.min(myProducts.length, FOUNDER_MIN_LISTINGS)}/{FOUNDER_MIN_LISTINGS}</strong>
                          </div>
                          <div className="w-full h-2 rounded-full bg-[#EFE2C6] overflow-hidden">
                            <div
                              className="h-full bg-[#B68B40] transition-all"
                              style={{ width: `${Math.min((myProducts.length / FOUNDER_MIN_LISTINGS) * 100, 100)}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                    <button
                      onClick={() => {
                        setEditFullName(profile?.full_name || '');
                        setEditUsername(profile?.username || '');
                        setEditCity(profile?.city || '');
                        setEditAvatarPreview(profile?.avatar_url || '');
                        setEditAvatarFile(null);
                        setEditingProfile(true);
                      }}
                      className="inline-flex items-center gap-1.5 bg-[#FAF8F5] border border-[#E7E2DA] text-[#1C1917] px-4 py-2.5 rounded-full text-xs font-medium hover:border-[#1C1917] transition"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Uredi profil</span>
                    </button>
                    <button
                      onClick={() => setView('sell')}
                      className="bg-[#1C1917] text-white px-5 py-2.5 rounded-full text-sm font-medium"
                    >
                      + Novi oglas
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-lg font-serif font-medium">Uredi profil</h3>
                    <button
                      type="button"
                      onClick={() => setEditingProfile(false)}
                      className="p-1.5 rounded-full hover:bg-[#F5F2EB]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-4">
                    <label className="relative cursor-pointer group">
                      <Avatar
                        url={editAvatarPreview}
                        name={editFullName || session.user.email}
                        size="lg"
                      />
                      <span className="absolute bottom-0 right-0 p-1.5 rounded-full bg-[#1C1917] text-white shadow">
                        <Camera className="w-3.5 h-3.5" />
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files[0];
                          if (file) {
                            setEditAvatarFile(file);
                            setEditAvatarPreview(URL.createObjectURL(file));
                          }
                        }}
                        className="hidden"
                      />
                    </label>
                    <div className="text-xs text-[#78716C]">
                      <p className="font-medium text-[#1C1917]">Profilna fotografija</p>
                      <p>Klikni na krug lijevo za promjenu slike.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs text-[#57534E] mb-1">Korisničko ime *</label>
                      <div className="relative">
                        <AtSign className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={editUsername}
                          onChange={(e) => setEditUsername(cleanUsername(e.target.value))}
                          placeholder="korisnicko.ime"
                          className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-[#E7E2DA] text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-[#57534E] mb-1">Ime i prezime *</label>
                      <input
                        type="text"
                        required
                        value={editFullName}
                        onChange={(e) => setEditFullName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7E2DA] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#57534E] mb-1">Grad</label>
                      <input
                        type="text"
                        value={editCity}
                        onChange={(e) => setEditCity(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7E2DA] text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingProfile(false)}
                      className="px-4 py-2 rounded-full border border-[#E7E2DA] text-xs font-medium"
                    >
                      Odustani
                    </button>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="px-5 py-2 rounded-full bg-[#1C1917] text-white text-xs font-medium disabled:opacity-50"
                    >
                      {savingProfile ? 'Spremanje...' : 'Spremi promjene'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {editingProduct && (
              <form
                onSubmit={handleUpdateProduct}
                className="bg-white p-6 rounded-3xl border border-[#C9A45C] mb-8 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-serif font-medium">Uredi oglas: {editingProduct.title}</h3>
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="p-1.5 rounded-full hover:bg-[#F5F2EB]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#57534E] mb-1">Naziv *</label>
                    <input
                      type="text"
                      required
                      value={editProdTitle}
                      onChange={(e) => setEditProdTitle(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#E7E2DA] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#57534E] mb-1">Cijena (KM) *</label>
                    <input
                      type="number"
                      step="0.5"
                      required
                      value={editProdPrice}
                      onChange={(e) => setEditProdPrice(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#E7E2DA] text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-[#57534E] mb-1">Kategorija</label>
                    <select
                      value={editProdCategory}
                      onChange={(e) => setEditProdCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E7E2DA] text-sm bg-white"
                    >
                      {CATEGORIES.filter(c => c !== 'Sve').map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#57534E] mb-1">Veličina</label>
                    <input
                      type="text"
                      value={editProdSize}
                      onChange={(e) => setEditProdSize(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#E7E2DA] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#57534E] mb-1">Brend</label>
                    <input
                      type="text"
                      value={editProdBrand}
                      onChange={(e) => setEditProdBrand(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#E7E2DA] text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#57534E] mb-1">Stanje</label>
                    <select
                      value={editProdCondition}
                      onChange={(e) => setEditProdCondition(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E7E2DA] text-sm bg-white"
                    >
                      {CONDITIONS.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#57534E] mb-1">Grad</label>
                    <input
                      type="text"
                      value={editProdCity}
                      onChange={(e) => setEditProdCity(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#E7E2DA] text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#57534E] mb-1">Opis</label>
                  <textarea
                    rows="2"
                    value={editProdDescription}
                    onChange={(e) => setEditProdDescription(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E7E2DA] text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="px-4 py-2 rounded-full border border-[#E7E2DA] text-xs font-medium"
                  >
                    Odustani
                  </button>
                  <button
                    type="submit"
                    disabled={savingProductEdit}
                    className="px-5 py-2 rounded-full bg-[#1C1917] text-white text-xs font-medium disabled:opacity-50"
                  >
                    {savingProductEdit ? 'Spremanje...' : 'Spremi izmjene'}
                  </button>
                </div>
              </form>
            )}

            <h3 className="text-lg font-serif font-medium mb-4">Moji objavljeni oglasi</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {myProducts.map(item => (
                <div key={item.id} className="bg-white rounded-2xl overflow-hidden border border-[#E7E2DA] relative group flex flex-col">
                  <img src={item.image_url} alt={item.title} className="w-full aspect-[3/4] object-cover" />
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEditingProduct(item)}
                      className="p-2 rounded-full bg-white/90 text-[#1C1917] hover:bg-white transition shadow-sm"
                      title="Uredi oglas"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProduct(item.id)}
                      className="p-2 rounded-full bg-white/90 text-red-600 hover:bg-red-50 transition shadow-sm"
                      title="Obriši oglas"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm">{item.price} KM</p>
                      <p className="text-xs text-[#57534E] truncate">{item.title}</p>
                    </div>
                    <select
                      value={getItemStatus(item)}
                      disabled={savingStatusId === item.id}
                      onChange={(e) => handleStatusChange(item.id, e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#E7E2DA] text-xs bg-[#FAF8F5] disabled:opacity-50"
                    >
                      {ITEM_STATUSES.map(st => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* GUMB ZA POVRATAK NA VRH */}
      {showScrollTop && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Vrati na vrh stranice"
          title="Vrati na vrh"
          className="fixed bottom-20 md:bottom-6 right-5 z-40 p-3 rounded-full bg-[#1C1917] text-white shadow-lg hover:bg-[#332E2A] transition"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#FAF8F5]/95 backdrop-blur border-t border-[#E7E2DA]">
        <div className="grid grid-cols-4 h-16 items-center">
          <button
            type="button"
            onClick={() => {
              setViewedUser(null);
              setView('home');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${
              view === 'home' && !onlyFavorites ? 'text-[#1C1917]' : 'text-[#78716C]'
            }`}
          >
            <Home className="w-4 h-4" />
            <span>Početna</span>
          </button>

          <button
            type="button"
            onClick={() => (session ? setView('sell') : openAuthView('login'))}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${
              view === 'sell' ? 'text-[#1C1917]' : 'text-[#78716C]'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>Prodaj</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!session) return openAuthView('login');
              fetchMessages(session.user.id);
              setView('messages');
            }}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${
              view === 'messages' ? 'text-[#1C1917]' : 'text-[#78716C]'
            }`}
          >
            <div className="relative">
              <MessageCircle className="w-4 h-4" />
              {session && receivedMessagesCount > 0 && (
                <span className="-top-1.5 -right-2.5 absolute min-w-[16px] h-[16px] px-1 rounded-full bg-[#8C6832] text-white text-[9px] font-semibold flex items-center justify-center">
                  {receivedMessagesCount > 99 ? '99+' : receivedMessagesCount}
                </span>
              )}
            </div>
            <span>Poruke</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!session) return openAuthView('login');
              setEditingProfile(false);
              setProfileMsg('');
              setView('profile');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${
              view === 'profile' ? 'text-[#1C1917]' : 'text-[#78716C]'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Profil</span>
          </button>
        </div>
      </nav>

      {/* PRODUCT MODAL */}
      {selectedProduct && (
        <div
          onClick={() => setSelectedProduct(null)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden grid grid-cols-1 md:grid-cols-2 shadow-2xl"
          >
            <div className="bg-[#F5F2EB] aspect-[3/4] md:aspect-auto relative flex items-center justify-center">
              <img src={currentModalImage} alt={selectedProduct.title} className="w-full h-full object-cover" />
              {modalImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setModalImageIndex(prev => (prev - 1 + modalImages.length) % modalImages.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-white/90 text-[#1C1917] shadow"
                    title="Prethodna slika"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalImageIndex(prev => (prev + 1) % modalImages.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-white/90 text-[#1C1917] shadow"
                    title="Sljedeća slika"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-black/65 text-white text-[11px]">
                    {modalImageIndex + 1}/{modalImages.length}
                  </span>
                </>
              )}
            </div>
            <div className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-2xl font-bold text-[#1C1917]">{selectedProduct.price} KM</span>
                    {getItemStatus(selectedProduct) !== 'Dostupno' && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#EFE9E0] text-[#8C6832]">
                        {getItemStatus(selectedProduct)}
                      </span>
                    )}
                  </div>
                  <button onClick={() => setSelectedProduct(null)} className="p-1.5 rounded-full hover:bg-[#F5F2EB]">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <h3 className="text-lg font-medium mt-2">{selectedProduct.title}</h3>
                <div className="flex flex-wrap gap-2 mt-3 text-xs">
                  {selectedProduct.brand && <span className="px-2.5 py-1 rounded-md bg-[#F5F2EB]">Brend: {selectedProduct.brand}</span>}
                  {selectedProduct.size && <span className="px-2.5 py-1 rounded-md bg-[#F5F2EB]">Veličina: {selectedProduct.size}</span>}
                  {selectedProduct.condition && <span className="px-2.5 py-1 rounded-md bg-[#F5F2EB]">{selectedProduct.condition}</span>}
                </div>
                <p className="text-sm text-[#57534E] mt-4 leading-relaxed">
                  {selectedProduct.description || 'Nema dodatnog opisa.'}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-[#EFECE6]">
                <button
                  type="button"
                  onClick={() =>
                    openPublicProfile({
                      id: selectedProduct.seller_id,
                      full_name: selectedProduct.profiles?.full_name,
                      username: selectedProduct.profiles?.username,
                      avatar_url: selectedProduct.profiles?.avatar_url,
                      city: selectedProduct.profiles?.city || selectedProduct.city,
                      founder_number: selectedProduct.profiles?.founder_number
                    })
                  }
                  className="flex items-center gap-3 mb-3 text-left hover:opacity-80 transition w-full"
                >
                  <Avatar
                    url={selectedProduct.profiles?.avatar_url}
                    name={selectedProduct.profiles?.username || selectedProduct.profiles?.full_name}
                    size="md"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <strong className="text-sm text-[#1C1917] truncate underline decoration-[#D6CFC5]">
                        {selectedProduct.profiles?.username
                          ? `@${selectedProduct.profiles.username}`
                          : selectedProduct.profiles?.full_name || 'ILERA član'}
                      </strong>
                      {hasFounderBadge(selectedProduct.seller_id, selectedProduct.profiles) && (
                        <FounderBadge
                          founderNumber={getFounderRank(selectedProduct.seller_id, selectedProduct.profiles)}
                          compact
                        />
                      )}
                    </div>
                    <p className="text-xs text-[#78716C]">{selectedProduct.city}</p>
                  </div>
                </button>
                <button
                  onClick={() => startChatWithSeller(selectedProduct)}
                  className="w-full bg-[#1C1917] text-white py-3 rounded-full text-sm font-medium hover:bg-[#332E2A] transition flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Pošalji upit prodavaču</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
