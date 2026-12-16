import React, { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Search, Plus, Heart, User, LogOut, Camera, MapPin, Tag,
  CheckCircle2, Sparkles, ShoppingBag, X, ShieldCheck, ArrowRight, Filter
} from 'lucide-react';

// OVDJE ZALIJEPI SVOJA DVA PODATKA IZ BILJEŠKI (između navodnika):
const SUPABASE_URL = 'https://wzvzqvonkomizwjivhfb.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_Zt4WafiwUOcPTl5LV99XXA_icP2Mdy0';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const CATEGORIES = ['Sve', 'Žene', 'Muškarci', 'Djeca', 'Obuća', 'Torbe i dodaci', 'Dom i ostalo'];
const CONDITIONS = ['Novo s etiketom', 'Novo bez etikete', 'Vrlo dobro', 'Dobro'];

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Navigacija i filteri
  const [view, setView] = useState('home'); // 'home' | 'sell' | 'auth' | 'profile'
  const [selectedCategory, setSelectedCategory] = useState('Sve');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [favorites, setFavorites] = useState([]);

  // Auth forma
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Forma za novi oglas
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
      if (session) fetchProfile(session.user.id);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) fetchProfile(session.user.id);
      else setProfile(null);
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
      .select('*, profiles(full_name, city, phone)')
      .order('created_at', { ascending: false });

    if (!error && data) setProducts(data);
    setLoading(false);
  }

  async function handleAuth(e) {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);

    if (isSignUp) {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) {
        setAuthError(error.message);
      } else if (data.user) {
        await supabase.from('profiles').upsert({
          id: data.user.id,
          full_name: fullName || email.split('@')[0],
          city: city || 'Bosna i Hercegovina'
        });
        setView('home');
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setAuthError('Pogrešan e-mail ili lozinka.');
      else setView('home');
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
    if (!session) return setView('auth');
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
      setView('home');
    } catch (err) {
      alert('Greška pri objavi oglasa: ' + err.message);
    } finally {
      setUploading(false);
    }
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

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] font-sans">
      {/* HEADER */}
      <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur border-b border-[#E7E2DA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
          {/* LOGO */}
          <button onClick={() => setView('home')} className="flex flex-col items-start text-left group">
            <span className="text-2xl sm:text-3xl font-serif tracking-[0.22em] font-semibold text-[#1C1917]">
              ILERA
            </span>
            <span className="text-[9px] tracking-[0.28em] text-[#78716C] uppercase">
              Discover. Sell. Relove.
            </span>
          </button>

          {/* SEARCH BAR */}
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

          {/* ACTIONS */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => (session ? setView('sell') : setView('auth'))}
              className="flex items-center gap-2 bg-[#1C1917] text-white px-4 sm:px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium hover:bg-[#332E2A] transition"
            >
              <Plus className="w-4 h-4" />
              <span>Prodaj odmah</span>
            </button>

            {session ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setView('profile')}
                  className="p-2.5 rounded-full bg-white border border-[#E7E2DA] hover:border-[#1C1917] transition"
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
                onClick={() => setView('auth')}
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
                  selectedCategory === cat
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
            {/* HERO BANNER */}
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
                  Objavi artikle iz svog ormara u manje od 60 sekundi i poveži se direktno s kupcima diljem Bosne i Hercegovine.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => (session ? setView('sell') : setView('auth'))}
                    className="inline-flex items-center gap-2 bg-[#1C1917] text-white px-6 py-3 rounded-full text-sm font-medium hover:bg-[#332E2A] transition"
                  >
                    <span>Objavi prvi oglas</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 w-full md:w-auto text-xs">
                <div className="bg-white/90 p-4 rounded-2xl border border-[#E7E2DA]">
                  <ShieldCheck className="w-5 h-5 text-[#8C6D46] mb-2" />
                  <p className="font-semibold text-[#1C1917]">0% provizije</p>
                  <p className="text-[#78716C] mt-0.5">Sav iznos od prodaje ostaje tebi.</p>
                </div>
                <div className="bg-white/90 p-4 rounded-2xl border border-[#E7E2DA]">
                  <ShoppingBag className="w-5 h-5 text-[#8C6D46] mb-2" />
                  <p className="font-semibold text-[#1C1917]">Brza objava</p>
                  <p className="text-[#78716C] mt-0.5">Uslikaj, opiši i prodaj u par klikova.</p>
                </div>
              </div>
            </div>

            {/* LISTINGS GRID */}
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
                  onClick={() => (session ? setView('sell') : setView('auth'))}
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
              {/* IMAGE UPLOAD */}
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
              {isSignUp ? 'Kreiraj ILERA račun' : 'Dobrodošla natrag'}
            </h2>
            <p className="text-xs text-center text-[#78716C] mb-6">
              {isSignUp ? 'Pridruži se zajednici i prodaj svoju odjeću besplatno.' : 'Prijavi se za objavu i kupovinu artikala.'}
            </p>

            {authError && (
              <div className="p-3 mb-4 rounded-xl bg-red-50 text-red-600 text-xs">{authError}</div>
            )}

            <form onSubmit={handleAuth} className="space-y-4">
              {isSignUp && (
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
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="E-mail adresa"
                className="w-full px-4 py-3 rounded-xl border border-[#E7E2DA] text-sm"
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Lozinka (min. 6 znakova)"
                className="w-full px-4 py-3 rounded-xl border border-[#E7E2DA] text-sm"
              />
              <button
                type="submit"
                disabled={authLoading}
                className="w-full bg-[#1C1917] text-white py-3 rounded-full text-sm font-medium hover:bg-[#332E2A] transition"
              >
                {authLoading ? 'Učitavanje...' : isSignUp ? 'Registriraj se' : 'Prijavi se'}
              </button>
            </form>

            <button
              onClick={() => setIsSignUp(!isSignUp)}
              className="w-full text-center text-xs text-[#57534E] mt-5 underline"
            >
              {isSignUp ? 'Već imaš račun? Prijavi se' : 'Nemaš račun? Registriraj se besplatno'}
            </button>
          </div>
        )}

        {/* PROFILE VIEW */}
        {view === 'profile' && session && (
          <div className="max-w-4xl mx-auto">
            <div className="bg-white p-6 rounded-3xl border border-[#E7E2DA] mb-8 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-serif font-medium">{profile?.full_name || session.user.email}</h2>
                <p className="text-sm text-[#78716C] flex items-center gap-1 mt-1">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{profile?.city || 'Bosna i Hercegovina'}</span>
                </p>
              </div>
              <button
                onClick={() => setView('sell')}
                className="bg-[#1C1917] text-white px-5 py-2.5 rounded-full text-sm font-medium"
              >
                + Novi oglas
              </button>
            </div>

            <h3 className="text-lg font-serif font-medium mb-4">Moji objavljeni oglasi</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {products.filter(p => p.seller_id === session.user.id).map(item => (
                <div key={item.id} className="bg-white rounded-2xl overflow-hidden border border-[#E7E2DA]">
                  <img src={item.image_url} alt={item.title} className="w-full aspect-[3/4] object-cover" />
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
                <p className="text-xs text-[#78716C] mb-3">
                  Prodavač: <strong className="text-[#1C1917]">{selectedProduct.profiles?.full_name || 'ILERA član'}</strong> ({selectedProduct.city})
                </p>
                <button
                  onClick={() => alert(`Kontaktiraj prodavača (${selectedProduct.profiles?.full_name || 'ILERA član'}) za dogovor oko slanja brzom poštom!`)}
                  className="w-full bg-[#1C1917] text-white py-3 rounded-full text-sm font-medium hover:bg-[#332E2A] transition"
                >
                  Kupi / Pošalji upit
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
