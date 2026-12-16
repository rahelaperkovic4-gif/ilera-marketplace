import React, { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Search, Plus, Heart, User, LogOut, Camera, MapPin,
  Sparkles, ShoppingBag, X, ShieldCheck, ArrowRight,
  MessageCircle, Send, Trash2, Award
} from 'lucide-react';

const SUPABASE_URL = 'https://wzvzqvonkomizwjivhfb.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind6dnpxdm9ua29taXp3aml2aGZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNzIzMzksImV4cCI6MjExMjk0ODMzOX0.o_Mg4Z9Dm1eNqWjC5ljwW221zbP6oayDV1Zspv_UlFs';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const CATEGORIES = ['Sve', 'Žene', 'Muškarci', 'Djeca', 'Obuća', 'Torbe i dodaci', 'Dom i ostalo'];
const CONDITIONS = ['Novo s etiketom', 'Novo bez etikete', 'Vrlo dobro', 'Dobro'];

function FounderBadge({ founderNumber, compact = false }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium bg-gradient-to-r from-[#F9F3E6] to-[#F1E4C8] text-[#8C6832] border border-[#C9A45C] shadow-xs ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs'
      }`}
      title="Jedan od prvih 50 prodavača na ILERA platformi"
    >
      <Award className={compact ? 'w-3 h-3 text-[#B68B40]' : 'w-3.5 h-3.5 text-[#B68B40]'} />
      <span>Osnivač{founderNumber ? ` #${founderNumber}` : ''}</span>
    </span>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [view, setView] = useState('home');
  const [selectedCategory, setSelectedCategory] = useState('Sve');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [favorites, setFavorites] = useState([]);

  const [messages, setMessages] = useState([]);
  const [activeChat, setActiveChat] = useState(null);
  const [newMessage, setNewMessage] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('Žene');
  const [size, setSize] = useState('');
  const [brand, setBrand] = useState('');
  const [condition, setCondition] = useState('Vrlo dobro');
  const [itemCity, setItemCity] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) {
        fetchProfile(session.user.id);
        fetchMessages(session.user.id);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      if (event === 'PASSWORD_RECOVERY') {
        setAuthMode('reset');
        setAuthError('');
        setAuthSuccess('Unesi svoju novu lozinku ispod.');
        setView('auth');
        return;
      }
      if (session) {
        fetchProfile(session.user.id);
        fetchMessages(session.user.id);
      } else {
        setProfile(null);
        setMessages([]);
      }
    });

    fetchProducts();
    return () => subscription.unsubscribe();
  }, []);

  async function fetchProfile(userId) {
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).single();
    if (data) {
      setProfile(data);
      setItemCity(data.city || '');
    }
  }

  async function fetchProducts() {
    setLoading(true);
    const { data, error } = await supabase
      .from('products')
      .select('*, profiles(full_name, city, is_founder, founder_number)')
      .order('created_at', { ascending: false });

    if (!error && data) setProducts(data);
    setLoading(false);
  }

  async function fetchMessages(userId) {
    const { data, error } = await supabase
      .from('messages')
      .select(`
        *,
        products(id, title, price, image_url),
        sender:profiles!messages_sender_id_fkey(id, full_name),
        receiver:profiles!messages_receiver_id_fkey(id, full_name)
      `)
      .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
      .order('created_at', { ascending: true });

    if (!error && data) setMessages(data);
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
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) {
        if (error.message.includes('already registered')) {
          setAuthError('Ovaj e-mail je već registriran. Pokušaj se prijaviti.');
        } else {
          setAuthError('Greška pri registraciji. Provjeri podatke i pokušaj ponovno.');
        }
      } else if (data.user) {
        await supabase.from('profiles').upsert({
          id: data.user.id,
          full_name: fullName || email.split('@')[0],
          city: city || 'Bosna i Hercegovina'
        });
        await fetchProfile(data.user.id);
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
        redirectTo: 'https://theilera.vercel.app'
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

  async function handleLogout() {
    await supabase.auth.signOut();
    setView('home');
  }

  function handleImageChange(e) {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  }

  async function handleCreateProduct(e) {
    e.preventDefault();
    if (!session) return openAuthView('login');
    if (!title || !price || !imageFile) {
      alert('Molimo unesite naziv, cijenu i dodajte fotografiju artikla.');
      return;
    }

    setUploading(true);
    try {
      const fileExt = imageFile.name.split('.').pop();
      const fileName = `${session.user.id}-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('product-images')
        .upload(fileName, imageFile);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('product-images')
        .getPublicUrl(fileName);

      const { error: insertError } = await supabase.from('products').insert({
        seller_id: session.user.id,
        title,
        description,
        price: parseFloat(price),
        category,
        size,
        brand,
        condition,
        city: itemCity || profile?.city || 'BiH',
        image_url: publicUrl
      });

      if (insertError) throw insertError;

      setTitle('');
      setDescription('');
      setPrice('');
      setSize('');
      setBrand('');
      setImageFile(null);
      setImagePreview('');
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
    await fetchProducts();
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
    setActiveChat({
      product,
      otherUserId: product.seller_id,
      otherUserName: product.profiles?.full_name || 'ILERA član'
    });
    setSelectedProduct(null);
    setView('messages');
    fetchMessages(session.user.id);
  }

  async function handleSendMessage(e) {
    e.preventDefault();
    if (!newMessage.trim() || !activeChat || !session) return;
    setSendingMsg(true);

    const { error } = await supabase.from('messages').insert({
      product_id: activeChat.product.id,
      sender_id: session.user.id,
      receiver_id: activeChat.otherUserId,
      content: newMessage.trim()
    });

    if (!error) {
      setNewMessage('');
      await fetchMessages(session.user.id);
    } else {
      alert('Greška pri slanju poruke: ' + error.message);
    }
    setSendingMsg(false);
  }

  function toggleFavorite(id) {
    setFavorites(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  }

  const filteredProducts = products.filter(p => {
    const matchesCat = selectedCategory === 'Sve' || p.category === selectedCategory;
    const matchesSearch =
      p.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.brand?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.city?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const myProducts = session ? products.filter(p => p.seller_id === session.user.id) : [];

  const conversations = [];
  if (session) {
    const map = new Map();
    messages.forEach(msg => {
      const otherUser = msg.sender_id === session.user.id ? msg.receiver : msg.sender;
      if (!otherUser || !msg.products) return;
      const key = `${msg.product_id}_${otherUser.id}`;
      map.set(key, {
        key,
        product: msg.products,
        otherUserId: otherUser.id,
        otherUserName: otherUser.full_name || 'ILERA član',
        lastMessage: msg.content,
        lastTime: msg.created_at
      });
    });
    conversations.push(...Array.from(map.values()).reverse());
  }

  const activeThreadMessages = activeChat
    ? messages.filter(
        m =>
          m.product_id === activeChat.product.id &&
          (m.sender_id === activeChat.otherUserId || m.receiver_id === activeChat.otherUserId)
      )
    : [];

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] font-sans">
      {/* HEADER */}
      <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur border-b border-[#E7E2DA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
          <button onClick={() => setView('home')} className="flex flex-col items-start text-left">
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
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pretraži brendove, odjeću, gradove..."
              className="w-full pl-11 pr-4 py-2.5 bg-white border border-[#E7E2DA] rounded-full text-sm focus:outline-none focus:border-[#1C1917]"
            />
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
                </button>
                <button
                  onClick={() => setView('profile')}
                  className={`p-2.5 rounded-full border transition ${
                    view === 'profile'
                      ? 'bg-[#1C1917] text-white border-[#1C1917]'
                      : 'bg-white border-[#E7E2DA] hover:border-[#1C1917]'
                  }`}
                  title="Moj profil"
                >
                  <User className="w-4 h-4" />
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
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pretraži artikle, brendove, grad..."
              className="w-full pl-10 pr-4 py-2 bg-white border border-[#E7E2DA] rounded-full text-sm focus:outline-none"
            />
          </div>
        </div>

        {/* CATEGORIES */}
        <div className="border-t border-[#EFECE6] bg-white/60">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-2 overflow-x-auto py-2.5 no-scrollbar">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => { setSelectedCategory(cat); setView('home'); }}
                className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ${
                  selectedCategory === cat && view === 'home'
                    ? 'bg-[#1C1917] text-white'
                    : 'text-[#57534E] hover:bg-[#EFECE6]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {view === 'home' && (
          <>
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
                    <span>Prvih 50 prodavača (3+ artikla) dobiva zlatni bedž osnivača</span>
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

            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-serif font-medium">
                {selectedCategory === 'Sve' ? 'Najnoviji oglasi' : selectedCategory}
              </h2>
              <span className="text-xs text-[#78716C]">{filteredProducts.length} artikala</span>
            </div>

            {loading ? (
              <div className="text-center py-20 text-[#78716C]">Učitavanje artikala...</div>
            ) : filteredProducts.length === 0 ? (
              <div className="text-center py-20 bg-white rounded-3xl border border-[#E7E2DA]">
                <ShoppingBag className="w-10 h-10 text-[#A8A29E] mx-auto mb-3" />
                <p className="text-base font-medium text-[#1C1917]">Još nema oglasa u ovoj kategoriji</p>
                <p className="text-sm text-[#78716C] mt-1 mb-5">Budi prva koja će objaviti artikal na ILERA platformi!</p>
                <button
                  onClick={() => (session ? setView('sell') : openAuthView('login'))}
                  className="bg-[#1C1917] text-white px-5 py-2.5 rounded-full text-sm font-medium"
                >
                  + Dodaj oglas
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {filteredProducts.map((item) => (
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
                      {item.profiles?.is_founder && (
                        <div className="absolute top-3 left-3">
                          <FounderBadge compact />
                        </div>
                      )}
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleFavorite(item.id); }}
                        className="absolute top-3 right-3 p-2 rounded-full bg-white/90 backdrop-blur text-[#1C1917] hover:scale-110 transition"
                      >
                        <Heart className={`w-4 h-4 ${favorites.includes(item.id) ? 'fill-red-500 text-red-500' : ''}`} />
                      </button>
                      {item.size && (
                        <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-white/90 text-[11px] font-medium">
                          Veličina: {item.size}
                        </span>
                      )}
                    </div>
                    <div onClick={() => setSelectedProduct(item)} className="p-3.5 cursor-pointer flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-base font-bold text-[#1C1917]">{item.price} KM</span>
                          {item.brand && <span className="text-[11px] text-[#78716C] uppercase truncate">{item.brand}</span>}
                        </div>
                        <h3 className="text-sm font-medium text-[#292524] line-clamp-1 mt-1">{item.title}</h3>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] text-[#78716C] mt-3 pt-2.5 border-t border-[#F5F2EB]">
                        <MapPin className="w-3 h-3" />
                        <span>{item.city || 'BiH'}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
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
                    Još nemaš poruka. Klikni na bilo koji oglas i pošalji upit prodavaču!
                  </div>
                ) : (
                  conversations.map((conv) => (
                    <button
                      key={conv.key}
                      onClick={() => setActiveChat(conv)}
                      className={`w-full p-4 text-left flex items-center gap-3 hover:bg-[#FAF8F5] transition ${
                        activeChat?.product.id === conv.product.id && activeChat?.otherUserId === conv.otherUserId
                          ? 'bg-[#EFE9E0]/60'
                          : ''
                      }`}
                    >
                      <img
                        src={conv.product.image_url}
                        alt={conv.product.title}
                        className="w-12 h-14 rounded-lg object-cover bg-[#F5F2EB] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#1C1917] truncate">{conv.otherUserName}</p>
                        <p className="text-xs text-[#8C6D46] truncate">{conv.product.title} • {conv.product.price} KM</p>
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
                    <div className="flex items-center gap-3">
                      <img
                        src={activeChat.product.image_url}
                        alt={activeChat.product.title}
                        className="w-11 h-12 rounded-lg object-cover"
                      />
                      <div>
                        <p className="text-sm font-semibold">{activeChat.otherUserName}</p>
                        <p className="text-xs text-[#78716C]">
                          Artikal: <strong>{activeChat.product.title}</strong> ({activeChat.product.price} KM)
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 p-5 overflow-y-auto space-y-3 max-h-[360px]">
                    {activeThreadMessages.length === 0 ? (
                      <div className="text-center text-xs text-[#78716C] py-10">
                        Napiši prvu poruku za <strong>{activeChat.otherUserName}</strong> (npr. je li artikal dostupan i kako šaljete).
                      </div>
                    ) : (
                      activeThreadMessages.map((msg) => {
                        const isMine = msg.sender_id === session.user.id;
                        return (
                          <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                            <div
                              className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm ${
                                isMine
                                  ? 'bg-[#1C1917] text-white rounded-br-sm'
                                  : 'bg-white border border-[#E7E2DA] text-[#1C1917] rounded-bl-sm'
                              }`}
                            >
                              {msg.content}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <form onSubmit={handleSendMessage} className="p-4 bg-white border-t border-[#EFECE6] flex gap-2">
                    <input
                      type="text"
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      placeholder="Napiši poruku..."
                      className="flex-1 px-4 py-2.5 rounded-full border border-[#E7E2DA] text-sm focus:outline-none focus:border-[#1C1917]"
                    />
                    <button
                      type="submit"
                      disabled={sendingMsg}
                      className="bg-[#1C1917] text-white px-5 py-2.5 rounded-full text-sm font-medium hover:bg-[#332E2A] transition flex items-center gap-1.5"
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
                  Fotografija artikla *
                </label>
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#D6CFC5] rounded-2xl p-6 cursor-pointer hover:border-[#1C1917] transition bg-[#FAF8F5]">
                  {imagePreview ? (
                    <img src={imagePreview} alt="Pregled" className="h-56 object-contain rounded-xl" />
                  ) : (
                    <>
                      <Camera className="w-8 h-8 text-[#78716C] mb-2" />
                      <span className="text-sm font-medium">Klikni za odabir fotografije</span>
                      <span className="text-xs text-[#78716C] mt-1">JPG, PNG ili WEBP</span>
                    </>
                  )}
                  <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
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
                {uploading ? 'Objavljivanje...' : 'Objavi oglas na ILERA'}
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
              {authMode === 'signup' && 'Pridruži se zajednici i prodaj svoju odjeću besplatno.'}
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
            <div className="bg-white p-6 rounded-3xl border border-[#E7E2DA] mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-2xl font-serif font-medium">{profile?.full_name || session.user.email}</h2>
                  {profile?.is_founder && <FounderBadge founderNumber={profile.founder_number} />}
                </div>
                <p className="text-sm text-[#78716C] flex items-center gap-1 mt-1">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{profile?.city || 'Bosna i Hercegovina'}</span>
                </p>
                {!profile?.is_founder && myProducts.length < 3 && (
                  <p className="text-xs text-[#8C6832] bg-[#F9F3E6] border border-[#E5D3AD] rounded-xl px-3 py-1.5 mt-3 inline-block">
                    Objavi još <strong>{3 - myProducts.length}</strong> {3 - myProducts.length === 1 ? 'artikal' : 'artikla'} i osvoji trajni zlatni bedž osnivača (za prvih 50 prodavača)!
                  </p>
                )}
              </div>
              <button
                onClick={() => setView('sell')}
                className="bg-[#1C1917] text-white px-5 py-2.5 rounded-full text-sm font-medium shrink-0 self-start sm:self-center"
              >
                + Novi oglas
              </button>
            </div>

            <h3 className="text-lg font-serif font-medium mb-4">Moji objavljeni oglasi</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {myProducts.map(item => (
                <div key={item.id} className="bg-white rounded-2xl overflow-hidden border border-[#E7E2DA] relative group">
                  <img src={item.image_url} alt={item.title} className="w-full aspect-[3/4] object-cover" />
                  <button
                    onClick={() => handleDeleteProduct(item.id)}
                    className="absolute top-2.5 right-2.5 p-2 rounded-full bg-white/90 text-red-600 hover:bg-red-50 transition shadow-sm"
                    title="Obriši oglas"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <div className="p-3">
                    <p className="font-bold text-sm">{item.price} KM</p>
                    <p className="text-xs text-[#57534E] truncate">{item.title}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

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
            <div className="bg-[#F5F2EB] aspect-[3/4] md:aspect-auto">
              <img src={selectedProduct.image_url} alt={selectedProduct.title} className="w-full h-full object-cover" />
            </div>
            <div className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-2xl font-bold text-[#1C1917]">{selectedProduct.price} KM</span>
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
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C] mb-3">
                  <span>
                    Prodavač: <strong className="text-[#1C1917]">{selectedProduct.profiles?.full_name || 'ILERA član'}</strong> ({selectedProduct.city})
                  </span>
                  {selectedProduct.profiles?.is_founder && (
                    <FounderBadge founderNumber={selectedProduct.profiles.founder_number} compact />
                  )}
                </div>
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
