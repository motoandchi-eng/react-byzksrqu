import React, { useState, useEffect, useRef, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, onSnapshot, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { 
  Wrench, Package, Truck, User, Clipboard, 
  CheckCircle, Clock, Search, Scan, AlertCircle, Play,
  Edit, Trash2, Download, Upload, Printer, UserPlus,
  Users, Settings, Check, X, TrendingUp, Save, Phone, MessageSquare, MapPin,
  Monitor, Layout, Cloud, List, Shield, Eye, AlertTriangle, Info, Mail
} from 'lucide-react';

// ==========================================
// 1. Firebase 雲端環境初始化
// ==========================================
const firebaseConfigStr = typeof __firebase_config !== 'undefined' ? __firebase_config : null;
const firebaseConfig = firebaseConfigStr ? JSON.parse(firebaseConfigStr) : null;
const app = firebaseConfig ? initializeApp(firebaseConfig) : null;
const auth = app ? getAuth(app) : null;
const db = app ? getFirestore(app) : null;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'rma-pro-app';

// ==========================================
// 全域常數與對應關係定義
// ==========================================
const STATUS_MAP = {
  1: { text: '待派車', color: 'bg-yellow-100 text-yellow-800' },
  2: { text: '物流收件中', color: 'bg-blue-100 text-blue-800' },
  3: { text: '已入庫-待領件', color: 'bg-purple-100 text-purple-800' },
  8: { text: '檢修待分配', color: 'bg-pink-100 text-pink-800' },
  5: { text: '工程師已領件', color: 'bg-indigo-100 text-indigo-800' },
  4: { text: '維修中', color: 'bg-orange-100 text-orange-800' },
  6: { text: '完修-待出庫', color: 'bg-teal-100 text-teal-800' },
  7: { text: '已寄回/結案', color: 'bg-gray-100 text-gray-800' },
};

const WARRANTY_OPTIONS = ['待確認', '保固內', '已過保'];
const WARRANTY_COLORS = {
  '保固內': 'bg-emerald-100 text-emerald-700 border-emerald-200',
  '已過保': 'bg-rose-100 text-rose-700 border-rose-200',
  '待確認': 'bg-slate-100 text-slate-500 border-slate-200'
};

const DEFAULT_PRODUCT_MODELS = [
  { category: '筆記型電腦系列', items: ['Gaming Laptop Pro', 'Creator Studio Book', 'Ultra-thin Office'] },
  { category: '桌上型主機系列', items: ['Office Desktop PC', 'Extreme Gaming Rig'] },
  { category: '電腦周邊配件', items: ['無線滑鼠', '機械鍵盤', '27吋高畫質螢幕', '雷射印表機'] },
  { category: '核心零組件', items: ['主機板', '顯示卡', '記憶體', '電源供應器'] }
];

const DEFAULT_ISSUE_TYPES = [
  { category: '電源與開機', items: ['無法開機/斷電', '耗電過快/發熱', '電池無法蓄電'] },
  { category: '顯示與螢幕', items: ['畫面/顯示異常', '螢幕破裂/漏液', '背光不亮'] },
  { category: '外觀與結構', items: ['按鍵損壞', '外殼破裂', '轉軸斷裂'] },
  { category: '系統與連線', items: ['系統/軟體異常', '連線/配對失敗', '網路時常斷線'] },
  { category: '零組件失效', items: ['風扇異音', '讀取緩慢', '過熱降頻'] },
  { category: '其他問題', items: ['其他'] }
];

const PRODUCT_ISSUE_MAP = {
  '筆記型電腦系列': ['電源與開機', '顯示與螢幕', '外觀與結構', '系統與連線', '其他問題'],
  '桌上型主機系列': ['電源與開機', '系統與連線', '零組件失效', '其他問題'],
  '電腦周邊配件': ['外觀與結構', '系統與連線', '其他問題'],
  '核心零組件': ['電源與開機', '零組件失效', '其他問題']
};

const SPARE_PARTS = [
  '無更換零件 (純軟體/保養)', '主機板 (MB)', '電源供應器 (PSU)', '散熱風扇 (Fan)', 
  '螢幕面板 (Panel)', '鍵盤模組 (KB)', '記憶體 (RAM)', '固態硬碟 (SSD)'
];

const DEFAULT_APPEARANCE_OPTIONS = ['無明顯外傷', '刮傷', '掉漆', '凹陷', '破損', '污漬', '其他'];
const DEFAULT_ACCESSORY_OPTIONS = ['無附件', '變壓器', '電源線', '原廠外盒', '滑鼠', '包裝包材', '其他'];

const PAYMENT_METHODS = ['未確認/未付款', '現金', '銀行匯款', '信用卡', '第三方支付'];
const INVOICE_TYPES = ['未開立', '二聯式實體發票', '三聯式實體發票', '雲端載具/電子發票'];

const FIELD_NAMES = {
  customerName: '客戶姓名',
  phone: '聯絡電話',
  email: '電子信箱',
  lineId: 'LINE ID',
  address: '地址',
  productCategory: '產品系列',
  productModel: '產品機型',
  sn: '序號(SN)',
  purchaseDate: '購買日期',
  warrantyStatus: '保固狀態',
  issueCategory: '故障類別',
  issueType: '故障項目',
  issue: '狀況描述',
  appearance: '外觀狀況',
  accessories: '隨附配件',
  status: '案件狀態',
  assignedEngineer: '負責工程師',
  inboundTracking: '來程單號',
  outboundTracking: '回程單號',
  partsUsed: '耗用料件',
  repairNotes: '維修紀錄',
  isUrgent: '急件狀態',
  repairCost: '維修報價',
  paymentMethod: '付款方式',
  invoiceType: '發票類型',
  invoiceNumber: '發票號碼'
};

const formatHistoryValue = (field, val) => {
  if (field === 'status') return STATUS_MAP[val]?.text || val;
  if (field === 'isUrgent') return val ? '是 (急件)' : '否 (一般)';
  if (val === '' || val === null || val === undefined) return '無';
  return val;
};

// 陣列操作小工具
const toggleArrayItem = (arr = [], val) => arr.includes(val) ? arr.filter(v => v !== val) : [...arr, val];

// ==========================================
// 輔助元件
// ==========================================
const BarcodeSVG = ({ value }) => {
  if (!value) return null;
  let bars = [];
  let x = 0;
  for (let i = 0; i < 35; i++) {
    let w = (value.charCodeAt(i % value.length) % 3) * 2 + 1;
    let space = (value.charCodeAt((i + 1) % value.length) % 2) * 2 + 2;
    bars.push(<rect key={i} x={x} y="0" width={w} height="60" fill="black" />);
    x += w + space;
  }
  return <svg width="100%" height="60" viewBox={`0 0 ${x} 60`} preserveAspectRatio="none">{bars}</svg>;
};

const Toast = ({ msg }) => {
  if (!msg) return null;
  return (
      <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[500] animate-in slide-in-from-top fade-in duration-300">
          <div className={`px-6 py-3 rounded-full shadow-2xl font-bold flex items-center ${msg.type === 'error' ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'}`}>
              {msg.type === 'error' ? <AlertCircle size={18} className="mr-2"/> : <Check size={18} className="mr-2"/>}
              {msg.text}
          </div>
      </div>
  );
};

// ==========================================
// 獨立視圖元件
// ==========================================

// --- 客戶端功能 ---
const CustomerView = ({ ctx }) => {
  const { generateId, saveRma, issueTypes, rmas, productModels, customerNotes } = ctx;
  const [formData, setFormData] = useState({ 
    name: '', email: '', lineId: '', phone: '', address: '', 
    productCategory: '', productModel: '', sn: '', purchaseDate: '', warrantyStatus: '待確認',
    issueCategory: '', issueType: '', issue: ''
  });
  const [searchPhone, setSearchPhone] = useState('');
  const [searchResult, setSearchResult] = useState(null);
  const [successModal, setSuccessModal] = useState(null); 

  const handleProductCategoryChange = (cat) => {
    setFormData({ ...formData, productCategory: cat, productModel: '', issueCategory: '', issueType: '' });
  };

  const handleIssueCategoryChange = (cat) => {
    setFormData({ ...formData, issueCategory: cat, issueType: '' });
  };

  const filteredIssueCategories = useMemo(() => {
    if (!formData.productCategory) return [];
    const allowed = PRODUCT_ISSUE_MAP[formData.productCategory];
    return allowed ? issueTypes.filter(it => allowed.includes(it.category)) : issueTypes;
  }, [formData.productCategory, issueTypes]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newRma = {
      id: generateId('RMA'),
      customerName: formData.name,
      email: formData.email,
      lineId: formData.lineId,
      phone: formData.phone,
      address: formData.address,
      productCategory: formData.productCategory,
      productModel: formData.productModel,
      sn: formData.sn,
      purchaseDate: formData.purchaseDate,
      warrantyStatus: formData.warrantyStatus,
      issueCategory: formData.issueCategory,
      issueType: formData.issueType,
      issue: formData.issue,
      appearance: '',
      accessories: '',
      isUrgent: false, // 客戶端固定不開放急件
      status: 1,
      repairCost: 0,
      paymentMethod: '未確認/未付款',
      invoiceType: '未開立',
      invoiceNumber: '',
      createdAt: new Date().toLocaleDateString(),
      timestamp: Date.now(),
      history: []
    };
    
    const isSuccess = await saveRma(newRma);
    if (isSuccess) {
      setSuccessModal(newRma.id);
      setFormData({ name: '', email: '', lineId: '', phone: '', address: '', productCategory: '', productModel: '', sn: '', purchaseDate: '', warrantyStatus: '待確認', issueCategory: '', issueType: '', issue: '' });
    }
  };

  const currentCategoryObj = productModels.find(m => m.category === formData.productCategory);
  const currentIssueCategoryObj = issueTypes.find(i => i.category === formData.issueCategory);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 text-xs sm:text-sm relative">
        <h2 className="text-lg sm:text-xl font-bold mb-4 flex items-center text-indigo-700"><Wrench className="mr-2"/> 線上報修申請</h2>
        
        {customerNotes && (
          <div className="mb-6 bg-blue-50 border border-blue-100 p-4 rounded-xl shadow-inner">
            <h3 className="text-blue-800 font-bold text-sm mb-2 flex items-center"><Info size={16} className="mr-1.5"/> 報修注意事項</h3>
            <p className="text-xs text-blue-700 leading-relaxed whitespace-pre-wrap">{customerNotes}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
              <div><label className="block text-xs font-bold text-gray-500 mb-1">姓名</label><input required className="w-full border p-2 rounded-lg focus:ring-2 focus:ring-indigo-50 outline-none" value={formData.name} onChange={e=>setFormData({...formData, name: e.target.value})} /></div>
              <div><label className="block text-xs font-bold text-gray-500 mb-1">電話</label><input required className="w-full border p-2 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" value={formData.phone} onChange={e=>setFormData({...formData, phone: e.target.value})} /></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
              <div><label className="block text-xs font-bold text-gray-500 mb-1">E-Mail (選填)</label><input type="email" className="w-full border p-2 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" value={formData.email} onChange={e=>setFormData({...formData, email: e.target.value})} placeholder="選填" /></div>
              <div><label className="block text-xs font-bold text-gray-500 mb-1">LINE ID</label><input className="w-full border p-2 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" value={formData.lineId} onChange={e=>setFormData({...formData, lineId: e.target.value})} placeholder="選填" /></div>
          </div>
          <div><label className="block text-xs font-bold text-gray-500 mb-1">收件地址</label><input required className="w-full border p-2 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" value={formData.address} onChange={e=>setFormData({...formData, address: e.target.value})} /></div>
          
          <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">產品系列</label>
                <select 
                  required 
                  className="w-full border p-2 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  value={formData.productCategory}
                  onChange={e => handleProductCategoryChange(e.target.value)}
                >
                  <option value="" disabled>請選擇系列</option>
                  {productModels.map(m => <option key={m.category} value={m.category}>{m.category}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">產品機型</label>
                <select 
                  required 
                  disabled={!formData.productCategory}
                  className="w-full border p-2 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all disabled:bg-slate-50"
                  value={formData.productModel}
                  onChange={e => setFormData({...formData, productModel: e.target.value})}
                >
                  <option value="" disabled>{formData.productCategory ? '請選擇機型' : '請先選系列'}</option>
                  {currentCategoryObj?.items?.map(item => <option key={item} value={item}>{item}</option>)}
                </select>
              </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">機器序號 (SN)</label>
                <input required className="w-full border p-2 rounded-lg font-mono outline-none focus:ring-2 focus:ring-indigo-500" value={formData.sn} onChange={e=>setFormData({...formData, sn: e.target.value})} />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">購買日期 (選填)</label>
                <input type="date" className="w-full border p-2 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-gray-700" value={formData.purchaseDate} onChange={e=>setFormData({...formData, purchaseDate: e.target.value})} />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">保固狀態 (選填)</label>
                <select 
                  className="w-full border p-2 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  value={formData.warrantyStatus}
                  onChange={e => setFormData({...formData, warrantyStatus: e.target.value})}
                >
                  <option value="待確認">不確定 / 待確認</option>
                  <option value="保固內">保固內</option>
                  <option value="已過保">已過保</option>
                </select>
              </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">故障類別</label>
                <select 
                  required 
                  disabled={!formData.productCategory}
                  className="w-full border p-2 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all disabled:bg-slate-50"
                  value={formData.issueCategory}
                  onChange={e => handleIssueCategoryChange(e.target.value)}
                >
                  <option value="" disabled>{formData.productCategory ? '請選擇類別' : '請先選產品'}</option>
                  {filteredIssueCategories.map(it => <option key={it.category} value={it.category}>{it.category}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">故障項目</label>
                <select 
                  required 
                  disabled={!formData.issueCategory}
                  className="w-full border p-2 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all disabled:bg-slate-50"
                  value={formData.issueType}
                  onChange={e => setFormData({...formData, issueType: e.target.value})}
                >
                  <option value="" disabled>{formData.issueCategory ? '請選擇項目' : '請先選類別'}</option>
                  {currentIssueCategoryObj?.items?.map(item => <option key={item} value={item}>{item}</option>)}
                </select>
              </div>
          </div>

          <div><label className="block text-xs font-bold text-gray-500 mb-1">備註/補充說明 (選填)</label><textarea className="w-full border p-2 rounded-lg h-20" value={formData.issue} onChange={e=>setFormData({...formData, issue: e.target.value})} placeholder="請補充詳細故障狀況..." /></div>

          <button type="submit" className="w-full bg-indigo-600 text-white py-3 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg active:scale-[0.98]">送出報修申請</button>
        </form>

        {successModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[300] p-4">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-8 text-center animate-in zoom-in duration-300">
              <div className="mx-auto bg-green-100 w-16 h-16 rounded-full flex items-center justify-center mb-4 shadow-inner">
                <Check className="text-green-600" size={36} />
              </div>
              <h3 className="text-2xl font-black text-slate-800 mb-2">報修申請成功！</h3>
              <p className="text-slate-500 text-sm mb-5 leading-relaxed">
                您的單號為：<br/>
                <span className="font-mono font-bold text-indigo-600 text-xl tracking-wider">{successModal}</span>
              </p>
              <button onClick={() => setSuccessModal(null)} className="w-full bg-indigo-600 text-white py-3 rounded-xl font-bold shadow-lg hover:bg-indigo-700 active:scale-[0.98] transition-all">
                確認
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 h-fit">
        <h2 className="text-xl font-bold mb-4 flex items-center text-gray-700"><Search className="mr-2"/> 進度查詢</h2>
        <div className="flex gap-2 mb-4">
          <input placeholder="輸入手機號碼查詢" className="flex-1 border p-3 rounded-xl shadow-inner outline-none focus:ring-2 focus:ring-indigo-100" value={searchPhone} onChange={e=>setSearchPhone(e.target.value)} />
          <button onClick={() => setSearchResult(rmas.filter(r => r.phone === searchPhone))} className="bg-slate-800 text-white px-6 rounded-xl hover:bg-black font-bold">查詢</button>
        </div>
        <div className="space-y-4">
          {searchResult && searchResult.length === 0 && <p className="text-center py-10 text-gray-400">查無相關報修資料</p>}
          {searchResult && searchResult.map(rma => (
            <div key={rma.id} className="border p-4 rounded-xl bg-slate-50 border-l-4 border-l-indigo-500 transition-all hover:shadow-md">
              <div className="flex justify-between items-center mb-1">
                <span className="font-bold text-slate-800 flex items-center">
                  #{rma.id}
                  {rma.isUrgent && <span className="bg-rose-500 text-white px-1.5 py-0.5 rounded text-[10px] font-black ml-2 animate-pulse">急件</span>}
                </span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${STATUS_MAP[rma.status].color}`}>{STATUS_MAP[rma.status].text}</span>
              </div>
              <p className="text-xs text-slate-500 mb-1">{rma.productCategory} / {rma.productModel}</p>
              <div className="flex justify-between items-center mt-1">
                <p className="text-xs text-rose-500 font-bold">問題：{rma.issueType}</p>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${WARRANTY_COLORS[rma.warrantyStatus] || WARRANTY_COLORS['待確認']}`}>
                    {rma.warrantyStatus || '待確認'}
                </span>
              </div>
              {rma.repairCost > 0 && (
                <div className="mt-2 pt-2 border-t border-slate-200 flex justify-between items-center">
                  <span className="text-xs text-slate-500 font-bold">維修報價</span>
                  <span className="text-sm font-black text-indigo-600">NT$ {rma.repairCost}</span>
                </div>
              )}
            </div>
          ))}
          {searchResult === null && <p className="text-center py-10 text-gray-400">請輸入電話查詢狀態</p>}
        </div>
      </div>
    </div>
  );
};

// --- 系統管理端 ---
const AdminView = ({ ctx }) => {
  const { 
    user, db, appId, rmas, staffAccounts, engineers, csStaff, productModels, issueTypes, appearanceOptions, accessoryOptions, customerNotes,
    saveRma, removeRma, saveEngineersList, saveCsStaffList, saveOptionsList, generateId, showMessage, 
    role, handleExportExcel, handleImportExcel 
  } = ctx;

  const isReadOnly = role === 'engineer_admin';
  const [editingId, setEditingId] = useState(null);
  const [editFormData, setEditFormData] = useState({});
  const [viewingRmaBase, setViewingRma] = useState(null); 
  const [printRmaData, setPrintRmaData] = useState(null); 
  
  const executeAdminPrint = () => {
      if (!printRmaData) return;
      const originalTitle = document.title;
      document.title = `RMA_工單_${printRmaData.id}`;
      window.print();
      setTimeout(() => { document.title = originalTitle; }, 1000);
  };

  const viewingRma = viewingRmaBase ? (rmas.find(r => r.id === viewingRmaBase.id) || viewingRmaBase) : null;

  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [accountFormData, setAccountFormData] = useState({ id: '', username: '', password: '', role: 'engineer', name: '', status: 'active' });
  const [accountDeleteConfirmId, setAccountDeleteConfirmId] = useState(null);
  
  const [selectedAccounts, setSelectedAccounts] = useState([]);
  const [isBatchDeleteConfirmOpen, setIsBatchDeleteConfirmOpen] = useState(false);

  const [selectedRmas, setSelectedRmas] = useState([]);
  const [isBatchRmaDeleteConfirmOpen, setIsBatchRmaDeleteConfirmOpen] = useState(false);

  const [manualInput, setManualInput] = useState({}); 
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false); 
  const [activeSettingTab, setActiveSettingTab] = useState('engineers'); 
  const [isKpiModalOpen, setIsKpiModalOpen] = useState(false); 
  const [kpiTimeRange, setKpiTimeRange] = useState('all');
  const [kpiStartDate, setKpiStartDate] = useState('');
  const [kpiEndDate, setKpiEndDate] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  
  const [settingDeleteConfirm, setSettingDeleteConfirm] = useState(null); 
  const [newItemName, setNewItemName] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newItemInputs, setNewItemInputs] = useState({});
  const [editingItemIdx, setEditingItemIdx] = useState(null);
  const [editingItemVal, setEditingItemVal] = useState('');
  const [notesInput, setNotesInput] = useState(customerNotes || '');

  useEffect(() => { setNotesInput(customerNotes || ''); }, [customerNotes]);

  const [addFormData, setAddFormData] = useState({ 
    customerName: '', email: '', phone: '', lineId: '', address: '', 
    productCategory: '', productModel: '', sn: '', purchaseDate: '', warrantyStatus: '待確認', 
    issueCategory: '', issueType: '', issue: '', inboundTracking: '', isUrgent: false,
    appearance: [], accessories: []
  });
  const [adminSearch, setAdminSearch] = useState('');

  const getCategoryByModel = (modelName) => {
    const found = productModels.find(g => Array.isArray(g.items) && g.items.includes(modelName));
    return found ? found.category : '未分類機型';
  };
  const getIssueCategoryByItem = (itemName) => {
    const found = issueTypes.find(g => Array.isArray(g.items) && g.items.includes(itemName));
    return found ? found.category : '未分類問題';
  };

  const editAllowedIssues = useMemo(() => {
    if (!editFormData.productCategory) return [];
    const allowed = PRODUCT_ISSUE_MAP[editFormData.productCategory];
    return allowed ? issueTypes.filter(it => allowed.includes(it.category)) : issueTypes;
  }, [editFormData.productCategory, issueTypes]);

  const addAllowedIssues = useMemo(() => {
    if (!addFormData.productCategory) return [];
    const allowed = PRODUCT_ISSUE_MAP[addFormData.productCategory];
    return allowed ? issueTypes.filter(it => allowed.includes(it.category)) : issueTypes;
  }, [addFormData.productCategory, issueTypes]);

  const saveAccount = async (e) => {
    e.preventDefault();
    const id = accountFormData.id || generateId('ACC');
    if (user && db) {
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'staff_accounts', id), { ...accountFormData, id });
    }
    showMessage(accountFormData.id ? '帳號編輯成功！' : '帳號建立成功！');
    setAccountFormData({ id: '', username: '', password: '', role: 'engineer', name: '', status: 'active' });
  };

  const initiateDeleteAccount = (id) => {
    if (id === 'acc-admin') {
      showMessage('預設管理員帳號無法刪除！', 'error');
      return;
    }
    setAccountDeleteConfirmId(id);
  };

  const confirmDeleteAccount = async () => {
    if (user && db && accountDeleteConfirmId) {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'staff_accounts', accountDeleteConfirmId));
      showMessage('帳號已刪除', 'error');
    }
    setAccountDeleteConfirmId(null);
  };

  const toggleSelectAllAccounts = (e) => {
    if (e.target.checked) {
      setSelectedAccounts(staffAccounts.map(acc => acc.id));
    } else {
      setSelectedAccounts([]);
    }
  };

  const toggleSelectAccount = (id) => {
    if (selectedAccounts.includes(id)) {
      setSelectedAccounts(selectedAccounts.filter(accId => accId !== id));
    } else {
      setSelectedAccounts([...selectedAccounts, id]);
    }
  };

  const handleBatchUpdateAccount = async (field, value) => {
    if (selectedAccounts.length === 0 || !user || !db) return;
    const promises = selectedAccounts.map(id => {
      const acc = staffAccounts.find(a => a.id === id);
      if (acc) {
        return setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'staff_accounts', id), { ...acc, [field]: value });
      }
      return Promise.resolve();
    });
    await Promise.all(promises);
    showMessage(`成功批次更新 ${selectedAccounts.length} 筆帳號${field === 'role' ? '權限' : '狀態'}！`);
    setSelectedAccounts([]);
  };

  const confirmBatchDeleteAccount = async () => {
    if (!user || !db) return;
    const promises = selectedAccounts.map(id => deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'staff_accounts', id)));
    await Promise.all(promises);
    showMessage(`成功批次刪除 ${selectedAccounts.length} 筆帳號！`, 'error');
    setSelectedAccounts([]);
    setIsBatchDeleteConfirmOpen(false);
  };

  const handleAddItem = async () => {
    const val = newItemName.trim();
    if (!val) return;
    if (activeSettingTab === 'engineers') {
        await saveEngineersList([...(Array.isArray(engineers)?engineers:[]), val]);
        showMessage('新增工程師成功！');
    } else if (activeSettingTab === 'cs_staff') {
        await saveCsStaffList([...(Array.isArray(csStaff)?csStaff:[]), val]);
        showMessage('新增客服人員成功！');
    } else if (activeSettingTab === 'appearance') {
        await saveOptionsList({ appearanceOptions: [...(Array.isArray(appearanceOptions)?appearanceOptions:[]), val] });
        showMessage('新增外觀狀況成功！');
    } else if (activeSettingTab === 'accessories') {
        await saveOptionsList({ accessoryOptions: [...(Array.isArray(accessoryOptions)?accessoryOptions:[]), val] });
        showMessage('新增隨附配件成功！');
    }
    setNewItemName('');
  };

  const handleAddCategory = async () => {
    const val = newCategoryName.trim();
    if (!val) return;
    if (activeSettingTab === 'models') {
       await saveOptionsList({ productModels: [...(Array.isArray(productModels)?productModels:[]), { category: val, items: [] }] });
    } else if (activeSettingTab === 'issues') {
       await saveOptionsList({ issueTypes: [...(Array.isArray(issueTypes)?issueTypes:[]), { category: val, items: [] }] });
    }
    setNewCategoryName('');
    showMessage('新增系列分類成功！');
  };

  const handleAddItemToGroup = async (gIdx) => {
     const val = (newItemInputs[gIdx] || '').trim();
     if (!val) return;

     if (activeSettingTab === 'models') {
        const newList = [...productModels];
        if (!newList[gIdx].items.includes(val)) {
            newList[gIdx].items.push(val);
            await saveOptionsList({ productModels: newList });
        }
     } else if (activeSettingTab === 'issues') {
        const newList = [...issueTypes];
        if (!newList[gIdx].items.includes(val)) {
            newList[gIdx].items.push(val);
            await saveOptionsList({ issueTypes: newList });
        }
     }
     setNewItemInputs({...newItemInputs, [gIdx]: ''});
     showMessage('新增項目成功！');
  };

  const handleRenameItem = async (oldVal) => {
    const val = editingItemVal.trim();
    if (!val || val === oldVal) return setEditingItemIdx(null);
    
    if (activeSettingTab === 'engineers') {
      const newList = engineers.map(e => e === oldVal ? val : e);
      await saveEngineersList(newList);
      const toUpdate = rmas.filter(r => r.assignedEngineer === oldVal);
      await Promise.all(toUpdate.map(r => saveRma({ ...r, assignedEngineer: val })));
    } else if (activeSettingTab === 'cs_staff') {
      const newList = csStaff.map(e => e === oldVal ? val : e);
      await saveCsStaffList(newList);
    } else if (activeSettingTab === 'appearance') {
      const newList = appearanceOptions.map(e => e === oldVal ? val : e);
      await saveOptionsList({ appearanceOptions: newList });
    } else if (activeSettingTab === 'accessories') {
      const newList = accessoryOptions.map(e => e === oldVal ? val : e);
      await saveOptionsList({ accessoryOptions: newList });
    }
    
    setEditingItemIdx(null);
    showMessage(`已將 ${oldVal} 變更為 ${val}`);
  };

  const executeRemoveItem = async () => {
    if (!settingDeleteConfirm) return;
    const { type, value, gIdx, iIdx } = settingDeleteConfirm;
    if (!value && type !== 'category') return;

    if (activeSettingTab === 'engineers') {
      await saveEngineersList(engineers.filter(e => e !== value));
    } else if (activeSettingTab === 'cs_staff') {
      await saveCsStaffList(csStaff.filter(e => e !== value));
    } else if (activeSettingTab === 'appearance') {
      await saveOptionsList({ appearanceOptions: appearanceOptions.filter(e => e !== value) });
    } else if (activeSettingTab === 'accessories') {
      await saveOptionsList({ accessoryOptions: accessoryOptions.filter(e => e !== value) });
    } else if (activeSettingTab === 'models') {
      const newList = [...productModels];
      if (type === 'category') newList.splice(gIdx, 1);
      else if (type === 'item') newList[gIdx].items.splice(iIdx, 1);
      await saveOptionsList({ productModels: newList });
    } else if (activeSettingTab === 'issues') {
      const newList = [...issueTypes];
      if (type === 'category') newList.splice(gIdx, 1);
      else if (type === 'item') newList[gIdx].items.splice(iIdx, 1);
      await saveOptionsList({ issueTypes: newList });
    }
    showMessage(`已移除`, 'error');
    setSettingDeleteConfirm(null);
  };

  const handleSaveNotes = async () => {
    await saveOptionsList({ customerNotes: notesInput });
    showMessage('注意事項儲存成功！');
  };

  const handleExportSettingsExcel = async () => {
    try {
      const XLSX = await import('https://cdn.sheetjs.com/xlsx-0.20.0/package/xlsx.mjs');
      let filename = "";
      let rows = [];
      if (['engineers', 'cs_staff', 'appearance', 'accessories'].includes(activeSettingTab)) {
        const listTitle = activeSettingTab === 'engineers' ? '工程師名單' : 
                          activeSettingTab === 'cs_staff' ? '客服名單' : 
                          activeSettingTab === 'appearance' ? '外觀狀況選項' : '隨附配件選項';
        const currentList = activeSettingTab === 'engineers' ? engineers : 
                            activeSettingTab === 'cs_staff' ? csStaff : 
                            activeSettingTab === 'appearance' ? appearanceOptions : accessoryOptions;
        rows = [[listTitle], ...(Array.isArray(currentList) ? currentList.map(item => [item]) : [])];
        filename = `系統參數_${listTitle}_${new Date().toISOString().slice(0,10)}.xlsx`;
      } else {
        rows = [['系列分類', '項目名稱']];
        const list = activeSettingTab === 'models' ? productModels : issueTypes;
        if (Array.isArray(list)) {
          list.forEach(group => {
             if (!group.items || group.items.length === 0) {
                rows.push([group.category, ""]);
             } else {
                group.items.forEach(item => {
                   rows.push([group.category, item]);
                });
             }
          });
        }
        filename = `系統參數_${activeSettingTab === 'models' ? '產品機型' : '故障類別'}_${new Date().toISOString().slice(0,10)}.xlsx`;
      }
      const ws = XLSX.utils.aoa_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Settings");
      XLSX.writeFile(wb, filename);
      showMessage('參數清單匯出 Excel 成功！');
    } catch(err) {
      showMessage('Excel 匯出失敗', 'error');
    }
  };

  const handleImportSettingsExcel = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const XLSX = await import('https://cdn.sheetjs.com/xlsx-0.20.0/package/xlsx.mjs');
      const reader = new FileReader();
      reader.onload = async (event) => {
        const data = new Uint8Array(event.target.result);
        const workbook = XLSX.read(data, {type: 'array'});
        const ws = workbook.Sheets[workbook.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json(ws, {header: 1});
        
        if (json.length < 2) {
           showMessage('匯入失敗：檔案格式不正確或無資料', 'error');
           return;
        }

        if (['engineers', 'cs_staff', 'appearance', 'accessories'].includes(activeSettingTab)) {
            const importedItems = json.slice(1).map(row => row[0]?.toString().trim()).filter(Boolean);
            const currentList = activeSettingTab === 'engineers' ? engineers : 
                                activeSettingTab === 'cs_staff' ? csStaff : 
                                activeSettingTab === 'appearance' ? appearanceOptions : accessoryOptions;
            const mergedList = Array.from(new Set([...(Array.isArray(currentList)?currentList:[]), ...importedItems]));
            if (activeSettingTab === 'engineers') {
                await saveEngineersList(mergedList);
                showMessage(`成功匯入工程師名單！`);
            } else if (activeSettingTab === 'cs_staff') {
                await saveCsStaffList(mergedList);
                showMessage(`成功匯入客服人員名單！`);
            } else if (activeSettingTab === 'appearance') {
                await saveOptionsList({ appearanceOptions: mergedList });
                showMessage(`成功匯入外觀狀況選項！`);
            } else if (activeSettingTab === 'accessories') {
                await saveOptionsList({ accessoryOptions: mergedList });
                showMessage(`成功匯入隨附配件選項！`);
            }
        } else {
            const list = activeSettingTab === 'models' ? productModels : issueTypes;
            const newList = Array.isArray(list) ? [...list] : [];
            json.slice(1).forEach(row => {
               const cat = row[0]?.toString().trim();
               const item = row[1]?.toString().trim();
               if (!cat) return;

               let group = newList.find(g => g.category === cat);
               if (!group) {
                  group = { category: cat, items: [] };
                  newList.push(group);
               }
               if (item && Array.isArray(group.items) && !group.items.includes(item)) {
                  group.items.push(item);
               }
            });

            if (activeSettingTab === 'models') {
              await saveOptionsList({ productModels: newList });
            } else if (activeSettingTab === 'issues') {
              await saveOptionsList({ issueTypes: newList });
            }
            showMessage(`成功匯入分類與項目！`);
        }
      };
      reader.readAsArrayBuffer(file);
    } catch(err) {
      showMessage('Excel 匯入失敗', 'error');
    }
    e.target.value = null; 
  };

  const startEdit = (rma) => {
    setEditingId(rma.id);
    setEditFormData({ 
      ...rma, 
      productCategory: rma.productCategory || getCategoryByModel(rma.productModel),
      issueCategory: rma.issueCategory || getIssueCategoryByItem(rma.issueType),
      warrantyStatus: rma.warrantyStatus || '待確認',
      purchaseDate: rma.purchaseDate || '',
      isUrgent: rma.isUrgent || false,
      appearance: rma.appearance ? rma.appearance.split(', ') : [],
      accessories: rma.accessories ? rma.accessories.split(', ') : [],
      repairCost: rma.repairCost || 0,
      paymentMethod: rma.paymentMethod || '未確認/未付款',
      invoiceType: rma.invoiceType || '未開立',
      invoiceNumber: rma.invoiceNumber || ''
    });
  };

  const saveEdit = async () => {
    const payload = { ...editFormData };
    if (Array.isArray(payload.appearance)) payload.appearance = payload.appearance.join(', ');
    if (Array.isArray(payload.accessories)) payload.accessories = payload.accessories.join(', ');
    await saveRma(payload);
    setEditingId(null);
    showMessage('案件更新成功');
  };

  const confirmDelete = async () => {
    if (deleteConfirmId) {
      await removeRma(deleteConfirmId);
      setDeleteConfirmId(null);
      showMessage('案件已刪除', 'error');
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    const id = generateId('RMA');
    const newRma = {
      id,
      customerName: addFormData.customerName,
      email: addFormData.email,
      phone: addFormData.phone,
      lineId: addFormData.lineId,
      address: addFormData.address,
      productCategory: addFormData.productCategory,
      productModel: addFormData.productModel,
      sn: addFormData.sn,
      purchaseDate: addFormData.purchaseDate,
      warrantyStatus: addFormData.warrantyStatus,
      issueCategory: addFormData.issueCategory,
      issueType: addFormData.issueType,
      issue: addFormData.issue,
      appearance: Array.isArray(addFormData.appearance) ? addFormData.appearance.join(', ') : '',
      accessories: Array.isArray(addFormData.accessories) ? addFormData.accessories.join(', ') : '',
      isUrgent: addFormData.isUrgent,
      inboundTracking: addFormData.inboundTracking,
      status: addFormData.inboundTracking ? 2 : 1,
      repairCost: 0,
      paymentMethod: '未確認/未付款',
      invoiceType: '未開立',
      invoiceNumber: '',
      createdAt: new Date().toLocaleDateString(),
      timestamp: Date.now()
    };
    await saveRma(newRma);
    setIsAddModalOpen(false);
    setAddFormData({ 
      customerName: '', email: '', phone: '', lineId: '', address: '', 
      productCategory: '', productModel: '', sn: '', purchaseDate: '', warrantyStatus: '待確認', 
      issueCategory: '', issueType: '', issue: '', inboundTracking: '', isUrgent: false,
      appearance: [], accessories: []
    });
    showMessage('手動建檔成功！');
  };

  const handleAutoDispatch = async (id) => {
    const r = rmas.find(x => x.id === id);
    if (r) {
      const hctNum = `HCT${Math.floor(100000000 + Math.random() * 900000000)}`;
      await saveRma({ ...r, status: 2, inboundTracking: hctNum });
      showMessage(`新竹物流取號成功：${hctNum}`);
    }
  };

  const handleManualDispatch = async (id) => {
    const code = manualInput[id];
    if (!code) return;
    const r = rmas.find(x => x.id === id);
    if (r) {
      await saveRma({ ...r, status: 2, inboundTracking: code });
      setManualInput({ ...manualInput, [id]: '' });
      showMessage('物流單號已手動綁定');
    }
  };

  const filteredRmas = rmas.filter(r => {
    const query = adminSearch.toLowerCase();
    return (
      r.id.toLowerCase().includes(query) ||
      (r.customerName && r.customerName.toLowerCase().includes(query)) ||
      (r.phone && r.phone.includes(query)) ||
      (r.sn && r.sn.toLowerCase().includes(query)) ||
      (r.productModel && r.productModel.toLowerCase().includes(query))
    );
  });

  const toggleSelectAllRmas = (e) => {
    if (e.target.checked) {
      setSelectedRmas(filteredRmas.map(r => r.id));
    } else {
      setSelectedRmas([]);
    }
  };

  const toggleSelectRma = (id) => {
    if (selectedRmas.includes(id)) {
      setSelectedRmas(selectedRmas.filter(rmaId => rmaId !== id));
    } else {
      setSelectedRmas([...selectedRmas, id]);
    }
  };

  const handleBatchUpdateRma = async (field, value) => {
    if (selectedRmas.length === 0 || !user || !db) return;
    const promises = selectedRmas.map(id => {
      const rma = rmas.find(r => r.id === id);
      if (rma) {
        const finalValue = value === 'UNASSIGN' ? null : value;
        let updatedRma = { ...rma, [field]: finalValue };
        if (field === 'status') {
          if (value === 6 && !rma.completedAt) updatedRma.completedAt = new Date().toLocaleString();
          if (value === 3 && !rma.receivedAt) updatedRma.receivedAt = new Date().toLocaleString();
        }
        return saveRma(updatedRma);
      }
      return Promise.resolve();
    });
    await Promise.all(promises);
    showMessage(`成功批次更新 ${selectedRmas.length} 筆工單！`);
    setSelectedRmas([]);
  };

  const confirmBatchDeleteRma = async () => {
    if (!user || !db) return;
    const promises = selectedRmas.map(id => deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'rmas', id)));
    await Promise.all(promises);
    showMessage(`成功批次刪除 ${selectedRmas.length} 筆工單！`, 'error');
    setSelectedRmas([]);
    setIsBatchRmaDeleteConfirmOpen(false);
  };

  const kpiStats = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const startOfYear = new Date(now.getFullYear(), 0, 1).getTime();

    const customStart = kpiStartDate ? new Date(kpiStartDate).getTime() : 0;
    const customEnd = kpiEndDate ? new Date(kpiEndDate).getTime() + 86399999 : Infinity; 

    const isInRange = (timestamp) => {
      if (!timestamp) return false;
      if (kpiTimeRange === 'today') return timestamp >= startOfToday;
      if (kpiTimeRange === 'month') return timestamp >= startOfMonth;
      if (kpiTimeRange === 'year') return timestamp >= startOfYear;
      if (kpiTimeRange === 'custom') return timestamp >= customStart && timestamp <= customEnd;
      return true; 
    };

    return Array.isArray(engineers) ? engineers.map(eng => {
        const engRmas = rmas.filter(r => r.assignedEngineer === eng);
        
        const validRmas = engRmas.filter(r => {
          if (kpiTimeRange === 'all') return true;
          const ts = r.status >= 6 ? r.completedTimestamp : (r.assignedTimestamp || r.timestamp);
          return isInRange(ts);
        });

        const completed = validRmas.filter(r => r.status >= 6);
        const pending = validRmas.filter(r => [3,4,5].includes(r.status));
        
        let totalTime = 0;
        let validCount = 0;
        completed.forEach(r => {
            if (r.completedTimestamp && r.assignedTimestamp) {
                totalTime += (r.completedTimestamp - r.assignedTimestamp);
                validCount++;
            }
        });
        const avgHours = validCount > 0 ? (totalTime / validCount / (1000 * 60 * 60)).toFixed(1) : 0;

        return { eng, total: validRmas.length, completed: completed.length, pending: pending.length, avgHours };
    }) : [];
  }, [engineers, rmas, kpiTimeRange, kpiStartDate, kpiEndDate]);

  const exportKpiExcel = async () => {
    try {
      const XLSX = await import('https://cdn.sheetjs.com/xlsx-0.20.0/package/xlsx.mjs');
      const headers = ['工程師姓名', '總指派件數', '檢修中', '已完修結案', '平均完修工時(小時)'];
      const rows = kpiStats.map(s => [s.eng, s.total, s.pending, s.completed, s.avgHours]);
      
      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "KPI_Report");
      
      const dateStr = kpiTimeRange === 'custom' ? `${kpiStartDate || 'start'}_to_${kpiEndDate || 'end'}` : kpiTimeRange;
      XLSX.writeFile(wb, `KPI_Report_${dateStr}_${new Date().toISOString().slice(0,10)}.xlsx`);
      showMessage('KPI 報表 Excel 匯出成功！');
    } catch(err) {
      showMessage('匯出失敗', 'error');
    }
  };

  const trackingCounts = {};
  rmas.forEach(r => {
    if (r.inboundTracking) {
      const t = r.inboundTracking.trim().toUpperCase();
      trackingCounts[t] = (trackingCounts[t] || 0) + 1;
    }
    if (r.outboundTracking) {
      const t = r.outboundTracking.trim().toUpperCase();
      trackingCounts[t] = (trackingCounts[t] || 0) + 1;
    }
  });

  const isTrackingDuplicate = (tracking) => tracking && tracking.trim() !== '' && trackingCounts[tracking.trim().toUpperCase()] > 1;

  return (
    <>
      <div className={`bg-white p-6 rounded-2xl shadow-sm border border-slate-200 relative ${printRmaData ? 'hidden' : 'block'} print:hidden`}>
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 gap-6">
          <div className="flex items-center space-x-2">
             <div className="bg-indigo-600 p-2.5 rounded-xl text-white shadow-lg"><Clipboard size={22}/></div>
             <div>
                <h2 className="text-xl font-black text-slate-800 tracking-tight leading-none">維修訂單雲端總表</h2>
                <span className="text-[10px] text-slate-400 font-bold uppercase mt-1 block">Cloud Operations</span>
             </div>
          </div>

          <div className="flex flex-col sm:flex-row w-full lg:w-auto gap-3">
             <div className="relative flex-1 sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16}/>
                <input 
                  type="text" 
                  placeholder="搜尋單號/姓名/SN..." 
                  className="w-full pl-10 pr-4 py-2 bg-slate-100 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-50 outline-none"
                  value={adminSearch}
                  onChange={e => setAdminSearch(e.target.value)}
                />
                {adminSearch && <button onClick={()=>setAdminSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300"><X size={14}/></button>}
             </div>

             <div className="flex gap-2 flex-wrap">
               {(role === 'admin' || role === 'supervisor' || role === 'team_leader') && (
                 <>
                   {(role === 'admin' || role === 'supervisor') && (
                     <button onClick={() => setIsKpiModalOpen(true)} className="bg-purple-100 text-purple-700 px-3 py-2 rounded-xl text-sm font-bold flex items-center hover:bg-purple-200 transition-colors shadow-sm">
                       <TrendingUp size={16} className="mr-1"/> KPI 報表
                     </button>
                   )}
                   {role === 'admin' && (
                     <button onClick={() => setIsAccountModalOpen(true)} className="bg-blue-100 text-blue-700 px-3 py-2 rounded-xl text-sm font-bold flex items-center hover:bg-blue-200 transition-colors shadow-sm">
                       <Users size={16} className="mr-1"/> 帳號管理
                     </button>
                   )}
                   <button onClick={() => setIsSettingsOpen(true)} className="bg-slate-100 text-slate-700 px-3 py-2 rounded-xl text-sm font-bold flex items-center hover:bg-slate-200 transition-colors shadow-sm">
                     <Settings size={16} className="mr-1"/> 系統設定
                   </button>
                   <label className="bg-emerald-600 text-white px-3 py-2 rounded-xl text-sm font-bold cursor-pointer flex items-center hover:bg-emerald-700 transition-colors shadow-sm">
                     <Upload size={16} className="mr-1"/> 系統匯入 (Excel)
                     <input type="file" accept=".xlsx, .xls" className="hidden" onChange={(e) => handleImportExcel(e, (n, u) => showMessage(`雲端匯入 Excel 完成！新增: ${n} 筆, 更新: ${u} 筆`))} />
                   </label>
                 </>
               )}
               {!isReadOnly && (
                 <button onClick={() => setIsAddModalOpen(true)} className="bg-orange-600 text-white px-3 py-2 rounded-xl text-sm font-bold flex items-center hover:bg-orange-700 transition-colors shadow-sm">
                   <UserPlus size={16} className="mr-1"/> 手動開單
                 </button>
               )}
               <button onClick={() => handleExportExcel(rmas, 'Admin_Full_Report')} className="bg-blue-600 text-white px-3 py-2 rounded-xl text-sm font-bold flex items-center hover:bg-blue-700 transition-colors shadow-sm">
                 <Download size={16} className="mr-1"/> 全庫匯出 (Excel)
               </button>
             </div>
          </div>
        </div>

        <div className="flex justify-end mb-2 text-rose-500 font-bold text-[11px] items-center">
            <AlertCircle size={14} className="mr-1"/> 系統會以紅色標記重複的「RMA單號」或「物流單號(可能有併箱情況)」
        </div>

        {selectedRmas.length > 0 && !isReadOnly && (
            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3 mb-4 flex items-center gap-3 flex-wrap animate-in fade-in">
                <span className="text-sm font-bold text-indigo-700 flex items-center"><CheckCircle className="mr-1.5" size={16}/> 已選取 {selectedRmas.length} 筆工單</span>
                <div className="h-4 w-px bg-indigo-200 mx-1 hidden sm:block"></div>
                <select
                    className="text-xs p-2 rounded-lg border-indigo-200 text-indigo-700 outline-none cursor-pointer bg-white focus:ring-2 focus:ring-indigo-100"
                    onChange={(e) => { if(e.target.value) { handleBatchUpdateRma('status', parseInt(e.target.value)); e.target.value=''; } }}
                    defaultValue=""
                >
                    <option value="" disabled>批次更改狀態...</option>
                    {Object.entries(STATUS_MAP).map(([key, val]) => (
                        <option key={key} value={key}>{val.text}</option>
                    ))}
                </select>
                <select
                    className="text-xs p-2 rounded-lg border-indigo-200 text-indigo-700 outline-none cursor-pointer bg-white focus:ring-2 focus:ring-indigo-100"
                    onChange={(e) => { if(e.target.value) { handleBatchUpdateRma('assignedEngineer', e.target.value); e.target.value=''; } }}
                    defaultValue=""
                >
                    <option value="" disabled>批次指派工程師...</option>
                    <option value="UNASSIGN">清空指派 (轉為未指派)</option>
                    {Array.isArray(engineers) && engineers.map(eng => <option key={eng} value={eng}>{eng}</option>)}
                </select>
                <button onClick={() => setIsBatchRmaDeleteConfirmOpen(true)} className="ml-auto text-xs bg-rose-600 text-white px-4 py-2 rounded-lg font-bold hover:bg-rose-700 shadow-sm transition-all flex items-center">
                    <Trash2 size={14} className="mr-1.5"/> 批次刪除
                </button>
            </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-slate-100">
          <table className="w-full text-left border-collapse min-w-[1200px]">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="p-4 w-12 text-center">
                  {!isReadOnly && <input type="checkbox" onChange={toggleSelectAllRmas} checked={selectedRmas.length === filteredRmas.length && filteredRmas.length > 0} className="accent-indigo-600 cursor-pointer w-4 h-4 rounded"/>}
                </th>
                <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">案件編號</th>
                <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">建檔日期</th>
                <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">客戶完整資訊</th>
                <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest min-w-[250px]">產品機型與故障</th>
                <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">負責工程師</th>
                <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">目前狀態</th>
                <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">物流單號</th>
                <th className="p-4 text-right">操作</th>
              </tr>
            </thead>
            {Object.keys(STATUS_MAP).map(statusKey => {
              const groupRmas = filteredRmas.filter(r => r.status === parseInt(statusKey));
              if (groupRmas.length === 0) return null;
              return (
                <tbody key={statusKey} className="divide-y divide-slate-100 text-xs">
                  <tr>
                    <td colSpan="9" className="bg-slate-100/60 p-3 border-y border-slate-200">
                      <div className="flex items-center">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${STATUS_MAP[statusKey].color}`}>
                          {STATUS_MAP[statusKey].text}
                        </span>
                        <span className="ml-3 text-xs font-bold text-slate-500">共 {groupRmas.length} 件</span>
                      </div>
                    </td>
                  </tr>
                  {groupRmas.map(rma => {
                    if (editingId === rma.id) {
                      const currentCategoryObj = productModels.find(m => m.category === editFormData.productCategory);
                      const currentIssueObj = issueTypes.find(i => i.category === editFormData.issueCategory);
                      return (
                        <tr key={rma.id} className="border-b bg-indigo-50/50">
                          <td className="p-4 text-center">
                             {!isReadOnly && <input type="checkbox" checked={selectedRmas.includes(rma.id)} onChange={() => toggleSelectRma(rma.id)} className="accent-indigo-600 cursor-pointer w-4 h-4 rounded"/>}
                          </td>
                          <td className="p-4 font-mono font-bold text-indigo-600">{rma.id}</td>
                          <td className="p-4 text-slate-500">{rma.createdAt}</td>
                          <td className="p-4 space-y-1">
                            <input className="w-full border p-1 text-xs rounded" value={editFormData.customerName || ''} onChange={e => setEditFormData({...editFormData, customerName: e.target.value})} placeholder="姓名" />
                            <input className="w-full border p-1 text-xs rounded" value={editFormData.phone || ''} onChange={e => setEditFormData({...editFormData, phone: e.target.value})} placeholder="電話" />
                            <input type="email" className="w-full border p-1 text-xs rounded" value={editFormData.email || ''} onChange={e => setEditFormData({...editFormData, email: e.target.value})} placeholder="E-Mail" />
                            <input className="w-full border p-1 text-xs rounded" value={editFormData.lineId || ''} onChange={e => setEditFormData({...editFormData, lineId: e.target.value})} placeholder="LINE ID" />
                            <textarea className="w-full border p-1 text-[10px] rounded h-12" value={editFormData.address || ''} onChange={e => setEditFormData({...editFormData, address: e.target.value})} placeholder="地址" />
                          </td>
                          <td className="p-4 space-y-1">
                            <div className="flex gap-1">
                              <select 
                                className="w-1/2 border p-1 text-xs rounded bg-white"
                                value={editFormData.productCategory || ''}
                                onChange={e => setEditFormData({...editFormData, productCategory: e.target.value, productModel: '', issueCategory: '', issueType: ''})}
                              >
                                <option value="">選擇系列</option>
                                {productModels.map(m => <option key={m.category} value={m.category}>{m.category}</option>)}
                              </select>
                              <select 
                                className="w-1/2 border p-1 text-xs rounded bg-white"
                                value={editFormData.productModel || ''}
                                onChange={e => setEditFormData({...editFormData, productModel: e.target.value})}
                                disabled={!editFormData.productCategory}
                              >
                                <option value="">選擇機型</option>
                                {currentCategoryObj?.items?.map(item => <option key={item} value={item}>{item}</option>)}
                              </select>
                            </div>
                            <div className="flex gap-1 mt-1">
                              <input className="w-1/3 border p-1 text-xs rounded font-mono" value={editFormData.sn || ''} onChange={e => setEditFormData({...editFormData, sn: e.target.value})} placeholder="SN" />
                              <input type="date" className="w-1/3 border p-1 text-[10px] rounded text-slate-600" value={editFormData.purchaseDate || ''} onChange={e => setEditFormData({...editFormData, purchaseDate: e.target.value})} title="購買日期" />
                              <select className="w-1/3 border p-1 text-[10px] rounded bg-white" value={editFormData.warrantyStatus || '待確認'} onChange={e => setEditFormData({...editFormData, warrantyStatus: e.target.value})}>
                                {WARRANTY_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                              </select>
                            </div>
                            
                            <div className="flex gap-1 mt-1 flex-wrap border border-slate-200 bg-white p-1 rounded">
                              <div className="w-full text-[10px] text-slate-500 font-bold mb-0.5">外觀狀況：</div>
                              {(appearanceOptions || []).map(opt => (
                                <label key={opt} className="flex items-center space-x-1 cursor-pointer mr-2 mb-1">
                                  <input type="checkbox" className="accent-indigo-600 w-3 h-3" checked={(editFormData.appearance || []).includes(opt)} onChange={() => setEditFormData({...editFormData, appearance: toggleArrayItem(editFormData.appearance, opt)})} />
                                  <span className="text-[10px] text-slate-600">{opt}</span>
                                </label>
                              ))}
                            </div>
                            <div className="flex gap-1 mt-1 flex-wrap border border-slate-200 bg-white p-1 rounded">
                              <div className="w-full text-[10px] text-slate-500 font-bold mb-0.5">隨附配件：</div>
                              {(accessoryOptions || []).map(opt => (
                                <label key={opt} className="flex items-center space-x-1 cursor-pointer mr-2 mb-1">
                                  <input type="checkbox" className="accent-indigo-600 w-3 h-3" checked={(editFormData.accessories || []).includes(opt)} onChange={() => setEditFormData({...editFormData, accessories: toggleArrayItem(editFormData.accessories, opt)})} />
                                  <span className="text-[10px] text-slate-600">{opt}</span>
                                </label>
                              ))}
                            </div>

                            <div className="flex gap-1 mt-1">
                              <select className="w-1/2 border p-1 text-[10px] rounded bg-white" value={editFormData.issueCategory || ''} onChange={e => setEditFormData({...editFormData, issueCategory: e.target.value, issueType: ''})} disabled={!editFormData.productCategory}>
                                <option value="">故障類別</option>
                                {editAllowedIssues.map(it => <option key={it.category} value={it.category}>{it.category}</option>)}
                              </select>
                              <select className="w-1/2 border p-1 text-[10px] rounded bg-white text-rose-500 font-bold" value={editFormData.issueType || ''} onChange={e => setEditFormData({...editFormData, issueType: e.target.value})} disabled={!editFormData.issueCategory}>
                                <option value="">選擇項目</option>
                                {currentIssueObj?.items?.map(i => <option key={i} value={i}>{i}</option>)}
                              </select>
                            </div>
                            <div className="flex items-center gap-2 mt-1 mb-1">
                              <label className="flex items-center space-x-1 cursor-pointer bg-rose-50 px-2 py-0.5 rounded border border-rose-100 w-max">
                                <input type="checkbox" checked={editFormData.isUrgent || false} onChange={e => setEditFormData({...editFormData, isUrgent: e.target.checked})} className="accent-rose-600 w-3 h-3" />
                                <span className="text-[10px] font-bold text-rose-600">標記為急件</span>
                              </label>
                            </div>
                            <textarea className="w-full border p-1 text-[10px] rounded h-12" value={editFormData.issue || ''} onChange={e => setEditFormData({...editFormData, issue: e.target.value})} placeholder="故障描述" />
                          </td>
                          <td className="p-4">
                            <select className="w-full border p-1 text-xs rounded bg-white focus:ring-2 focus:ring-indigo-500" value={editFormData.assignedEngineer || ''} onChange={e => setEditFormData({...editFormData, assignedEngineer: e.target.value})}>
                              <option value="">未指派</option>
                              {Array.isArray(engineers) && engineers.map(eng => <option key={eng} value={eng}>{eng}</option>)}
                            </select>
                          </td>
                          <td className="p-4">
                            <select 
                                className="w-full border p-1 text-xs rounded bg-white" 
                                value={editFormData.status || 1} 
                                onChange={e => setEditFormData({...editFormData, status: parseInt(e.target.value)})}
                              >
                                {Object.entries(STATUS_MAP).map(([key, val]) => (
                                  <option key={key} value={key}>{val.text}</option>
                                ))}
                              </select>
                            </td>
                            <td className="p-4 space-y-1">
                              <div className="flex items-center">
                                <span className="text-xs text-slate-500 mr-1 w-4">入:</span>
                                <input 
                                  className="w-full border p-1 text-xs rounded" 
                                  value={editFormData.inboundTracking || ''} 
                                  onChange={e => setEditFormData({...editFormData, inboundTracking: e.target.value})} 
                                  placeholder="來程單號" 
                                />
                              </div>
                              <div className="flex items-center">
                                <span className="text-xs text-slate-500 mr-1 w-4">出:</span>
                                <input 
                                  className="w-full border p-1 text-xs rounded" 
                                  value={editFormData.outboundTracking || ''} 
                                  onChange={e => setEditFormData({...editFormData, outboundTracking: e.target.value})} 
                                  placeholder="回程單號" 
                                />
                              </div>
                              <div className="mt-2 pt-2 border-t border-slate-200 space-y-1">
                                <div className="flex items-center">
                                  <span className="text-[10px] text-slate-500 font-bold mr-1 w-8">報價:</span>
                                  <input type="number" className="w-full border p-1 text-xs rounded" value={editFormData.repairCost || ''} onChange={e => setEditFormData({...editFormData, repairCost: Number(e.target.value)})} placeholder="金額" />
                                </div>
                                <select className="w-full border p-1 text-[10px] rounded bg-white" value={editFormData.paymentMethod || ''} onChange={e => setEditFormData({...editFormData, paymentMethod: e.target.value})}>
                                  {PAYMENT_METHODS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                                </select>
                                <select className="w-full border p-1 text-[10px] rounded bg-white" value={editFormData.invoiceType || ''} onChange={e => setEditFormData({...editFormData, invoiceType: e.target.value})}>
                                  {INVOICE_TYPES.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                                </select>
                                <input type="text" className="w-full border p-1 text-[10px] rounded" value={editFormData.invoiceNumber || ''} onChange={e => setEditFormData({...editFormData, invoiceNumber: e.target.value})} placeholder="發票號碼" />
                              </div>
                            </td>
                            <td className="p-4 text-right whitespace-nowrap">
                              <div className="flex space-x-1 justify-end">
                                <button onClick={saveEdit} className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-emerald-700 shadow-md transition-all">儲存</button>
                                <button onClick={() => setEditingId(null)} className="bg-slate-400 text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-slate-500 transition-all">取消</button>
                              </div>
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr key={rma.id} className="border-b hover:bg-slate-50/80 transition-colors group">
                          <td className="p-4 text-center">
                             {!isReadOnly && <input type="checkbox" checked={selectedRmas.includes(rma.id)} onChange={() => toggleSelectRma(rma.id)} className="accent-indigo-600 cursor-pointer w-4 h-4 rounded"/>}
                          </td>
                          <td className="p-4 text-slate-500">
                            <div className={`font-mono font-bold w-max mb-1 flex items-center ${rma.id && trackingCounts[rma.id] > 1 ? 'text-rose-600' : 'text-indigo-600'}`}>
                              {rma.id}
                              {rma.isUrgent && <span className="bg-rose-500 text-white px-1.5 py-0.5 rounded text-[10px] font-black ml-1 animate-pulse">急件</span>}
                              {rma.id && trackingCounts[rma.id] > 1 && <AlertCircle size={14} className="ml-1 inline" title="系統中有重複的單號" />}
                            </div>
                            <div>{rma.createdAt}</div>
                            {rma.lastModifiedBy && <div className="text-[10px] text-indigo-400 font-bold mt-1" title={rma.lastModifiedAt}>編輯: {rma.lastModifiedBy}</div>}
                          </td>
                        <td className="p-4 max-w-[250px]">
                          <div className="font-bold text-slate-800 text-sm">{rma.customerName}</div>
                          <div className="flex items-center text-slate-500 mt-1"><Phone size={10} className="mr-1.5 text-indigo-400"/> {rma.phone}</div>
                          {rma.email && <div className="flex items-center text-slate-500 mt-0.5 text-[10px] truncate"><Mail size={10} className="mr-1.5 text-indigo-400 shrink-0"/> {rma.email}</div>}
                          {rma.lineId && <div className="flex items-center text-emerald-600 font-bold mt-0.5"><MessageSquare size={10} className="mr-1.5 text-emerald-400"/> {rma.lineId}</div>}
                          <div className="flex items-start text-slate-400 leading-tight mt-1"><MapPin size={10} className="mr-1.5 mt-0.5 text-slate-300 flex-shrink-0"/> {rma.address}</div>
                        </td>
                        <td className="p-4 max-w-[250px]">
                          <div className="text-[10px] text-indigo-400 font-bold mb-1">{rma.productCategory || getCategoryByModel(rma.productModel)}</div>
                          <div className="text-sm font-bold text-slate-700">{rma.productModel}</div>
                          <div className="mt-1 flex items-center gap-2">
                            <span className="text-[10px] text-slate-400 font-mono">SN: {rma.sn}</span>
                            <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${WARRANTY_COLORS[rma.warrantyStatus || '待確認']}`}>
                              {rma.warrantyStatus || '待確認'}
                            </span>
                          </div>
                          <div className="mt-1.5">
                             <span className="text-[10px] bg-rose-50 text-rose-600 px-1.5 py-0.5 rounded-md font-bold inline-block mb-1 border border-rose-100">[{rma.issueCategory || getIssueCategoryByItem(rma.issueType)}] {rma.issueType}</span>
                             <p className="text-slate-500 line-clamp-2 leading-relaxed" title={rma.issue}>{rma.issue || '無說明'}</p>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex flex-col items-start">
                            <span className={`px-2 py-1 rounded-lg font-bold flex items-center w-max mb-1 ${rma.assignedEngineer ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-400'}`}>
                              <User size={10} className="mr-1.5"/> {rma.assignedEngineer || '尚未指派'}
                            </span>
                            {rma.assignedAt && <span className="text-[9px] text-slate-400 font-mono tracking-tighter">派件: {rma.assignedAt}</span>}
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex flex-col items-start space-y-1">
                            <span className={`px-2 py-1 rounded text-[10px] font-black uppercase shadow-sm border ${STATUS_MAP[rma.status].color}`}>{STATUS_MAP[rma.status].text}</span>
                            {rma.receivedAt && <span className="text-[10px] text-slate-500 font-mono">入庫: {rma.receivedAt}</span>}
                            {rma.completedAt && rma.status >= 6 && <span className="text-[10px] text-teal-600 font-mono">完修: {rma.completedAt}</span>}
                          </div>
                        </td>
                        <td className="p-4 text-slate-600">
                          <div className={`mb-1 flex items-center w-max ${isTrackingDuplicate(rma.inboundTracking) ? 'text-rose-600 font-bold bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200' : ''}`}>
                            入: {rma.inboundTracking || '無'}
                            {isTrackingDuplicate(rma.inboundTracking) && <AlertCircle size={12} className="ml-1" title="此物流單號重複 (可能併箱)" />}
                          </div>
                          <div className={`flex items-center w-max ${isTrackingDuplicate(rma.outboundTracking) ? 'text-rose-600 font-bold bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200' : ''}`}>
                            出: {rma.outboundTracking || '無'}
                            {isTrackingDuplicate(rma.outboundTracking) && <AlertCircle size={12} className="ml-1" title="此物流單號重複 (可能併箱)" />}
                          </div>
                        </td>
                        <td className="p-4">
                            <div className="flex flex-col space-y-2 w-48">
                              {!isReadOnly && rma.status === 1 && (
                                <div className="flex flex-col space-y-2 pb-3 mb-1 border-b border-slate-100">
                                  <button onClick={() => handleAutoDispatch(rma.id)} className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-blue-700 shadow-sm transition-all">
                                    自動取號 (新竹物流)
                                  </button>
                                  <div className="flex space-x-1">
                                    <input
                                      type="text"
                                      placeholder="手動輸入單號"
                                      className="border-2 border-slate-200 p-1.5 text-xs rounded-lg w-full outline-none focus:border-indigo-500 transition-colors"
                                      value={manualInput[rma.id] || ''}
                                      onChange={(e) => setManualInput({...manualInput, [rma.id]: e.target.value})}
                                    />
                                    <button onClick={() => handleManualDispatch(rma.id)} className="bg-slate-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-slate-700 shadow-sm transition-all">
                                      綁定
                                    </button>
                                  </div>
                                </div>
                              )}
                              <div className="flex justify-end space-x-2">
                                <button onClick={() => setViewingRma(rma)} className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg border border-emerald-100 transition-all" title="檢視明細">
                                  <Eye size={16} />
                                </button>
                                {!isReadOnly && (
                                  <>
                                    <button onClick={() => startEdit(rma)} className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg border border-indigo-100 transition-all" title="編輯">
                                      <Edit size={16} />
                                    </button>
                                    <button onClick={() => setDeleteConfirmId(rma.id)} className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg border border-rose-100 transition-all" title="刪除">
                                      <Trash2 size={16} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                );
              })}
            {filteredRmas.length === 0 && (
              <tbody>
                <tr>
                  <td colSpan="9" className="p-20 text-center text-slate-300 font-bold italic">找不到符合條件的案件</td>
                </tr>
              </tbody>
            )}
          </table>
        </div>
      </div>

      {/* 帳號管理彈窗 */}
      {isAccountModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[200] p-4 print:hidden">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl flex flex-col max-h-[90vh] animate-in zoom-in duration-200 overflow-hidden">
            <div className="bg-slate-800 p-5 text-white flex justify-between items-center shrink-0">
              <h3 className="font-bold flex items-center text-lg tracking-wider"><Users className="mr-2" size={20}/> 系統帳號與權限管理</h3>
              <button onClick={() => { setIsAccountModalOpen(false); setAccountFormData({ id: '', username: '', password: '', role: 'engineer', name: '', status: 'active' }); setSelectedAccounts([]); }} className="hover:bg-slate-700 p-1.5 rounded-full transition-colors"><X size={20}/></button>
            </div>
            <div className="p-6 flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 bg-slate-50 overflow-y-auto lg:overflow-hidden min-h-0">
              
              {/* 左側：新增/編輯表單 */}
              <div className="lg:col-span-1 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm h-fit lg:max-h-full lg:overflow-y-auto">
                <h4 className="font-black text-slate-700 mb-4 flex items-center">
                  <Shield size={16} className="mr-2 text-indigo-500"/> 
                  {accountFormData.id ? '編輯帳號' : '新增帳號'}
                </h4>
                <form onSubmit={saveAccount} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">員工姓名</label>
                    <input required className="w-full border-2 border-slate-200 p-2.5 rounded-xl text-sm focus:border-indigo-500 outline-none" value={accountFormData.name} onChange={e=>setAccountFormData({...accountFormData, name: e.target.value})} placeholder="例如：王大明" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">登入帳號 (Username)</label>
                    <input required className="w-full border-2 border-slate-200 p-2.5 rounded-xl text-sm focus:border-indigo-500 outline-none font-mono" value={accountFormData.username} onChange={e=>setAccountFormData({...accountFormData, username: e.target.value})} placeholder="英文或數字" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">登入密碼</label>
                    <input type="text" required className="w-full border-2 border-slate-200 p-2.5 rounded-xl text-sm focus:border-indigo-500 outline-none font-mono" value={accountFormData.password} onChange={e=>setAccountFormData({...accountFormData, password: e.target.value})} placeholder="輸入密碼" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">系統權限角色</label>
                    <select className="w-full border-2 border-slate-200 p-2.5 rounded-xl text-sm focus:border-indigo-500 outline-none bg-white" value={accountFormData.role} onChange={e=>setAccountFormData({...accountFormData, role: e.target.value})}>
                      <option value="admin">系統管理員</option>
                      <option value="supervisor">主管</option>
                      <option value="team_leader">組長</option>
                      <option value="customer_service">客服人員</option>
                      <option value="warehouse">物流倉管</option>
                      <option value="engineer">維修工程師</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">帳號狀態</label>
                    <div className="flex space-x-4 mt-1">
                      <label className="flex items-center space-x-2 text-sm cursor-pointer">
                        <input type="radio" name="status" value="active" checked={accountFormData.status === 'active'} onChange={e=>setAccountFormData({...accountFormData, status: e.target.value})} className="accent-indigo-600"/>
                        <span className="font-bold text-emerald-600">啟用</span>
                      </label>
                      <label className="flex items-center space-x-2 text-sm cursor-pointer">
                        <input type="radio" name="status" value="inactive" checked={accountFormData.status === 'inactive'} onChange={e=>setAccountFormData({...accountFormData, status: e.target.value})} className="accent-rose-600"/>
                        <span className="font-bold text-rose-500">停用</span>
                      </label>
                    </div>
                  </div>
                  <div className="pt-4 flex gap-2">
                    {accountFormData.id && (
                      <button type="button" onClick={() => setAccountFormData({ id: '', username: '', password: '', role: 'engineer', name: '', status: 'active' })} className="flex-1 bg-slate-100 text-slate-600 py-2.5 rounded-xl font-bold hover:bg-slate-200 transition-colors">
                        取消
                      </button>
                    )}
                    <button type="submit" className="flex-1 bg-indigo-600 text-white py-2.5 rounded-xl font-bold hover:bg-indigo-700 shadow-md shadow-indigo-100 transition-all">
                      儲存帳號
                    </button>
                  </div>
                </form>
              </div>

              {/* 右側：帳號列表 */}
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-full min-h-[400px] lg:min-h-0">
                 <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center flex-wrap gap-2 shrink-0">
                   <h4 className="font-bold text-slate-700">現有帳號列表</h4>
                   {selectedAccounts.length > 0 && (
                     <div className="flex items-center space-x-2 bg-indigo-50 px-3 py-1.5 rounded-lg border border-indigo-100 animate-in fade-in flex-wrap gap-y-2">
                       <span className="text-xs font-bold text-indigo-700 mr-1 whitespace-nowrap">已選取 {selectedAccounts.length} 筆</span>
                       <select 
                         className="text-xs p-1.5 rounded-md border-indigo-200 text-indigo-700 outline-none cursor-pointer bg-white"
                         onChange={(e) => { if(e.target.value) { handleBatchUpdateAccount('role', e.target.value); e.target.value=''; } }}
                         defaultValue=""
                       >
                         <option value="" disabled>批次改權限...</option>
                         <option value="admin">系統管理員</option>
                         <option value="supervisor">主管</option>
                         <option value="team_leader">組長</option>
                         <option value="customer_service">客服人員</option>
                         <option value="warehouse">物流倉管</option>
                         <option value="engineer">維修工程師</option>
                       </select>
                       <select 
                         className="text-xs p-1.5 rounded-md border-indigo-200 text-indigo-700 outline-none cursor-pointer bg-white"
                         onChange={(e) => { if(e.target.value) { handleBatchUpdateAccount('status', e.target.value); e.target.value=''; } }}
                         defaultValue=""
                       >
                         <option value="" disabled>批次改狀態...</option>
                         <option value="active">啟用</option>
                         <option value="inactive">停用</option>
                       </select>
                       <button onClick={() => {
                           if(selectedAccounts.includes('acc-admin')) {
                               showMessage('包含預設管理員，無法批次刪除', 'error');
                               return;
                           }
                           setIsBatchDeleteConfirmOpen(true);
                       }} className="text-xs bg-rose-600 text-white px-3 py-1.5 rounded-md font-bold hover:bg-rose-700 shadow-sm transition-all">刪除</button>
                     </div>
                   )}
                 </div>
                 <div className="overflow-y-auto flex-1 relative">
                   <table className="w-full text-left border-collapse">
                     <thead className="bg-slate-50 sticky top-0 z-10 shadow-sm">
                       <tr>
                         <th className="p-3 w-10 text-center"><input type="checkbox" onChange={toggleSelectAllAccounts} checked={selectedAccounts.length === staffAccounts.length && staffAccounts.length > 0} className="accent-indigo-600 cursor-pointer w-4 h-4"/></th>
                         <th className="p-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">員工姓名</th>
                         <th className="p-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">登入帳號</th>
                         <th className="p-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">角色權限</th>
                         <th className="p-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">狀態</th>
                         <th className="p-3 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">操作</th>
                       </tr>
                     </thead>
                     {['admin', 'supervisor', 'team_leader', 'customer_service', 'warehouse', 'engineer'].map(roleKey => {
                       const roleAccs = staffAccounts.filter(a => a.role === roleKey);
                       if (roleAccs.length === 0) return null;
                       const ROLE_NAMES = { admin: '系統管理員', supervisor: '主管', team_leader: '組長', customer_service: '客服人員', warehouse: '物流倉管', engineer: '維修工程師' };
                       return (
                         <tbody key={roleKey} className="divide-y divide-slate-100">
                           <tr className="bg-slate-100/50">
                             <td colSpan="6" className="p-2 px-3 text-xs font-bold text-slate-600 border-y border-slate-200">
                               {ROLE_NAMES[roleKey]} <span className="text-slate-400">({roleAccs.length})</span>
                             </td>
                           </tr>
                           {roleAccs.map(acc => (
                             <tr key={acc.id} className={`transition-colors ${selectedAccounts.includes(acc.id) ? 'bg-indigo-50/50' : 'hover:bg-slate-50'}`}>
                               <td className="p-3 text-center"><input type="checkbox" checked={selectedAccounts.includes(acc.id)} onChange={() => toggleSelectAccount(acc.id)} className="accent-indigo-600 cursor-pointer w-4 h-4"/></td>
                               <td className="p-3 text-sm font-bold text-slate-800">{acc.name}</td>
                               <td className="p-3 text-sm font-mono text-slate-600">{acc.username}</td>
                               <td className="p-3">
                                 <span className="text-xs font-bold bg-slate-100 text-slate-600 px-2 py-1 rounded">
                                    {ROLE_NAMES[acc.role]}
                                 </span>
                               </td>
                               <td className="p-3">
                                 <span className={`text-xs font-black uppercase px-2 py-1 rounded ${acc.status === 'active' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-500'}`}>
                                   {acc.status === 'active' ? '啟用' : '停用'}
                                 </span>
                               </td>
                               <td className="p-3 text-right">
                                  <button onClick={() => setAccountFormData(acc)} className="p-1.5 text-indigo-500 hover:bg-indigo-50 rounded transition-colors mr-1" title="編輯帳號"><Edit size={16}/></button>
                                  <button onClick={() => initiateDeleteAccount(acc.id)} className="p-1.5 text-rose-500 hover:bg-rose-50 rounded transition-colors" title="刪除帳號"><Trash2 size={16}/></button>
                               </td>
                             </tr>
                           ))}
                         </tbody>
                       );
                     })}
                   </table>
                 </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* 維修工單檢視明細彈窗 */}
      {viewingRmaBase && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center z-[300] p-4 print:hidden">
           <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl overflow-hidden animate-in zoom-in duration-200 flex flex-col max-h-[90vh]">
              <div className="bg-slate-800 p-5 text-white flex justify-between items-center shrink-0">
                  <h3 className="font-bold flex items-center text-lg tracking-wider"><Clipboard className="mr-3 text-indigo-400" size={24}/> 維修工單明細 <span className="ml-3 px-2 py-0.5 bg-slate-700 rounded-md text-xs font-mono">{viewingRma?.id}</span></h3>
                  <div className="flex space-x-2">
                      <button onClick={() => setPrintRmaData(viewingRma)} className="hover:bg-slate-700 p-1.5 rounded-full transition-colors flex items-center" title="列印工單">
                          <Printer size={20}/>
                      </button>
                      <button onClick={() => setViewingRma(null)} className="hover:bg-slate-700 p-1.5 rounded-full transition-colors"><X size={20}/></button>
                  </div>
              </div>
              <div className="p-8 overflow-y-auto flex-1 bg-slate-50/50 space-y-8">
                  
                  <div className="flex justify-between items-end border-b border-slate-200 pb-4">
                     <div className="flex items-center space-x-3">
                        <span className={`px-4 py-1.5 rounded-xl font-black uppercase text-sm ${STATUS_MAP[viewingRma?.status]?.color}`}>{STATUS_MAP[viewingRma?.status]?.text}</span>
                        {viewingRma?.isUrgent && <span className="px-3 py-1.5 rounded-lg border text-xs font-bold bg-rose-500 text-white border-rose-600 animate-pulse flex items-center"><AlertCircle size={14} className="mr-1"/>急件</span>}
                        <span className={`px-3 py-1.5 rounded-lg border text-xs font-bold ${WARRANTY_COLORS[viewingRma?.warrantyStatus || '待確認']}`}>
                            {viewingRma?.warrantyStatus || '待確認'}
                        </span>
                     </div>
                     <div className="text-right">
                        <div className="text-xs font-bold text-slate-400 uppercase">建檔 / 更新紀錄</div>
                        <div className="font-mono font-black text-slate-700 mt-0.5">{viewingRma?.createdAt}</div>
                        {viewingRma?.lastModifiedBy && (
                            <div className="text-[10px] text-indigo-600 font-bold mt-1 flex items-center justify-end">
                                <Edit size={10} className="mr-1"/> {viewingRma?.lastModifiedBy} 
                                <span className="text-slate-400 ml-1 font-mono">({viewingRma?.lastModifiedAt})</span>
                            </div>
                        )}
                     </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                     <div className="space-y-4">
                         <h4 className="text-sm font-black text-slate-400 uppercase tracking-widest flex items-center"><User size={16} className="mr-2"/> 客戶資訊</h4>
                         <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                             <div className="flex"><span className="w-20 text-xs font-bold text-slate-400">姓名</span> <span className="font-black text-slate-800">{viewingRma?.customerName}</span></div>
                             <div className="flex"><span className="w-20 text-xs font-bold text-slate-400">電話</span> <span className="font-mono font-bold text-slate-700">{viewingRma?.phone}</span></div>
                             <div className="flex"><span className="w-20 text-xs font-bold text-slate-400">E-Mail</span> <span className="font-bold text-slate-700">{viewingRma?.email || '無紀錄'}</span></div>
                             <div className="flex"><span className="w-20 text-xs font-bold text-slate-400">LINE ID</span> <span className="font-bold text-emerald-600">{viewingRma?.lineId || '無紀錄'}</span></div>
                             <div className="flex"><span className="w-20 text-xs font-bold text-slate-400">地址</span> <span className="text-sm font-bold text-slate-700 leading-relaxed">{viewingRma?.address}</span></div>
                         </div>
                     </div>
                     <div className="space-y-4">
                         <h4 className="text-sm font-black text-slate-400 uppercase tracking-widest flex items-center"><Package size={16} className="mr-2"/> 設備狀況</h4>
                         <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                             <div className="flex"><span className="w-24 text-xs font-bold text-slate-400">產品機型</span> <span className="font-black text-slate-800">{viewingRma?.productModel}</span></div>
                             <div className="flex"><span className="w-24 text-xs font-bold text-slate-400">機器序號</span> <span className="font-mono font-bold text-indigo-600 bg-indigo-50 px-2 rounded">{viewingRma?.sn}</span></div>
                             <div className="flex"><span className="w-24 text-xs font-bold text-slate-400">購買日期</span> <span className="font-bold text-slate-800">{viewingRma?.purchaseDate || '未提供'}</span></div>
                             <div className="flex"><span className="w-24 text-xs font-bold text-slate-400">外觀狀況</span> <span className="font-bold text-slate-700">{viewingRma?.appearance || '未提供'}</span></div>
                             <div className="flex"><span className="w-24 text-xs font-bold text-slate-400">隨附配件</span> <span className="font-bold text-slate-700">{viewingRma?.accessories || '未提供'}</span></div>
                             <div className="flex"><span className="w-24 text-xs font-bold text-slate-400">故障類別</span> <span className="font-bold text-rose-600 bg-rose-50 px-2 rounded">{viewingRma?.issueType}</span></div>
                             <div className="pt-2 border-t border-slate-100">
                                 <span className="block text-xs font-bold text-slate-400 mb-1">客述說明</span>
                                 <p className="text-sm font-medium text-slate-700 bg-slate-50 p-3 rounded-lg">{viewingRma?.issue || '無說明'}</p>
                             </div>
                         </div>
                     </div>
                  </div>

                  <div className="space-y-4">
                      <h4 className="text-sm font-black text-slate-400 uppercase tracking-widest flex items-center"><Wrench size={16} className="mr-2"/> 維修處理紀錄</h4>
                      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="space-y-3">
                              <div className="flex"><span className="w-24 text-xs font-bold text-slate-400">負責工程師</span> <span className="font-black text-indigo-700">{viewingRma?.assignedEngineer || '未指派'}</span></div>
                              <div className="flex"><span className="w-24 text-xs font-bold text-slate-400">派件時間</span> <span className="font-mono text-sm text-slate-600">{viewingRma?.assignedAt || '-'}</span></div>
                              <div className="flex"><span className="w-24 text-xs font-bold text-slate-400">完修時間</span> <span className="font-mono text-sm text-teal-600 font-bold">{viewingRma?.completedAt || '-'}</span></div>
                              <div className="flex items-start pt-2"><span className="w-24 text-xs font-bold text-slate-400">耗用料件</span> <span className="flex-1 font-bold text-slate-800 bg-slate-100 px-2 py-1 rounded">{viewingRma?.partsUsed || '無紀錄'}</span></div>
                          </div>
                          <div>
                              <span className="block text-xs font-bold text-slate-400 mb-2">檢修處置紀錄</span>
                              <p className="text-sm font-medium text-slate-700 bg-slate-50 p-4 rounded-xl border border-slate-100 min-h-[100px] whitespace-pre-wrap">
                                {viewingRma?.repairNotes || '工程師尚未填寫維修紀錄。'}
                              </p>
                          </div>
                      </div>
                  </div>

                  <div className="space-y-4">
                      <h4 className="text-sm font-black text-slate-400 uppercase tracking-widest flex items-center"><Clipboard size={16} className="mr-2"/> 報價與帳務資訊</h4>
                      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap gap-6">
                          <div className="flex-1 min-w-[120px]">
                              <div className="text-xs font-bold text-slate-400 mb-1">維修報價</div>
                              <div className="font-black text-indigo-600 text-lg">NT$ {viewingRma?.repairCost || 0}</div>
                          </div>
                          <div className="flex-1 min-w-[120px]">
                              <div className="text-xs font-bold text-slate-400 mb-1">付款方式</div>
                              <div className="font-bold text-slate-800">{viewingRma?.paymentMethod || '未確認/未付款'}</div>
                          </div>
                          <div className="flex-1 min-w-[120px]">
                              <div className="text-xs font-bold text-slate-400 mb-1">發票類型</div>
                              <div className="font-bold text-slate-800">{viewingRma?.invoiceType || '未開立'}</div>
                          </div>
                          <div className="flex-1 min-w-[120px]">
                              <div className="text-xs font-bold text-slate-400 mb-1">發票號碼</div>
                              <div className="font-mono font-bold text-slate-800">{viewingRma?.invoiceNumber || '-'}</div>
                          </div>
                      </div>
                  </div>

                  <div className="space-y-4">
                      <h4 className="text-sm font-black text-slate-400 uppercase tracking-widest flex items-center"><Truck size={16} className="mr-2"/> 物流與倉管歷程</h4>
                      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between md:items-center gap-4">
                          <div className="flex-1 border-r border-slate-100 pr-4">
                              <div className="text-xs font-bold text-slate-400 mb-1">入庫收件狀態</div>
                              <div className="font-mono font-bold text-indigo-600">{viewingRma?.inboundTracking || '尚未產生來程單號'}</div>
                              {viewingRma?.receivedAt && <div className="text-xs text-slate-500 mt-1">入庫打卡：{viewingRma?.receivedAt}</div>}
                          </div>
                          <div className="flex-1 pl-4">
                              <div className="text-xs font-bold text-slate-400 mb-1">完修出庫狀態</div>
                              <div className="font-mono font-bold text-teal-600">{viewingRma?.outboundTracking || '尚未產生回程單號'}</div>
                          </div>
                      </div>
                  </div>

                  {/* 新增：修改與異動紀錄 */}
                  <div className="space-y-4">
                      <h4 className="text-sm font-black text-slate-400 uppercase tracking-widest flex items-center"><Clock size={16} className="mr-2"/> 異動與修改紀錄</h4>
                      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                        {viewingRma?.history && viewingRma.history.length > 0 ? (
                          <div className="space-y-4 max-h-60 overflow-y-auto pr-2">
                            {[...viewingRma.history].reverse().map((log, idx) => (
                              <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                                <div className="flex justify-between items-center mb-3 border-b border-slate-200 pb-2">
                                  <span className="font-bold text-slate-700 flex items-center"><Edit size={14} className="mr-1.5"/> {log.modifiedBy}</span>
                                  <span className="text-xs text-slate-400 font-mono">{log.modifiedAt}</span>
                                </div>
                                <div className="space-y-2">
                                  {log.changes.map((c, cIdx) => (
                                    <div key={cIdx} className="text-xs flex flex-col sm:flex-row sm:items-start">
                                      <span className="font-bold text-slate-500 w-24 shrink-0">{FIELD_NAMES[c.field] || c.field}:</span>
                                      <div className="flex-1 flex flex-wrap items-center gap-2 mt-1 sm:mt-0">
                                        <span className="text-rose-400 line-through bg-rose-50 px-2 py-0.5 rounded">{formatHistoryValue(c.field, c.oldValue)}</span>
                                        <span className="text-slate-300">➔</span>
                                        <span className="text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded">{formatHistoryValue(c.field, c.newValue)}</span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-slate-400 text-sm font-bold italic text-center py-4">尚無異動紀錄</p>
                        )}
                      </div>
                  </div>

              </div>
           </div>
        </div>
      )}

      {/* 工單列印預覽彈窗 (AdminView) */}
      {printRmaData && (
          <div className="fixed inset-0 w-full min-h-screen bg-slate-200 z-[600] print:static print:inset-auto print:min-h-0 print:bg-white print:overflow-visible overflow-y-auto">
            {/* Header (Hidden in print) */}
            <div className="print:hidden sticky top-0 z-50 bg-slate-900 text-white p-5 shadow-2xl flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-black flex items-center tracking-tight"><Printer className="mr-3 text-indigo-400" size={28}/> 工單列印預覽</h2>
                <p className="text-sm text-slate-400 mt-1">請放入 A4 紙張，確認無誤後點擊正式列印。</p>
              </div>
              <div className="flex space-x-4">
                <button onClick={executeAdminPrint} className="bg-indigo-600 px-8 py-3 rounded-xl font-black text-lg hover:bg-indigo-700 shadow-lg shadow-indigo-900 transition-all active:scale-95">
                  正式列印
                </button>
                <button onClick={() => setPrintRmaData(null)} className="bg-slate-700 border border-slate-600 px-8 py-3 rounded-xl font-bold hover:bg-slate-600 transition-colors">
                  取消返回
                </button>
              </div>
            </div>

            {/* Printable A4 Page */}
            <div className="p-8 print:p-0 flex justify-center print:block print:w-full">
              <div className="bg-white p-10 w-[210mm] min-h-[297mm] shadow-2xl print:shadow-none print:w-full print:h-auto print:p-0 text-slate-800 relative mx-auto">
                  {printRmaData.isUrgent && <div className="absolute top-10 right-10 border-4 border-rose-600 text-rose-600 text-4xl font-black px-6 py-3 rounded-2xl transform rotate-12 opacity-80 print:opacity-100 uppercase tracking-widest z-10 pointer-events-none">急件 URGENT</div>}
                  {/* 標題與條碼 */}
                  <div className="flex justify-between items-start border-b-2 border-slate-800 pb-6 mb-6">
                      <div>
                          <h1 className="text-3xl font-black tracking-widest text-slate-900 mb-2">Axiom 維修服務中心</h1>
                          <h2 className="text-xl font-bold text-slate-600 tracking-widest">系統維修工單 (RMA Ticket)</h2>
                      </div>
                      <div className="text-right flex flex-col items-end">
                          <div className="scale-90 origin-right mb-1"><BarcodeSVG value={printRmaData.id} /></div>
                          <div className="font-mono font-black text-lg tracking-widest text-slate-800">{printRmaData.id}</div>
                      </div>
                  </div>

                  {/* 基本資訊摘要 */}
                  <div className="flex justify-between items-end mb-6 text-sm font-bold text-slate-600">
                      <div className="flex space-x-6">
                          <div><span className="text-slate-400 mr-1">建檔日期:</span> {printRmaData.createdAt}</div>
                          <div><span className="text-slate-400 mr-1">目前狀態:</span> {STATUS_MAP[printRmaData.status]?.text}</div>
                      </div>
                      <div><span className="text-slate-400 mr-1">列印時間:</span> {new Date().toLocaleString()}</div>
                  </div>

                  {/* 兩欄式: 客戶 & 產品 */}
                  <div className="grid grid-cols-2 gap-6 mb-6">
                      <div className="border border-slate-300 rounded-xl p-5">
                          <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-4 border-b border-slate-100 pb-2">客戶資訊 Customer</h3>
                          <div className="space-y-3 text-sm">
                              <div className="flex"><span className="w-20 font-bold text-slate-500">姓名:</span> <span className="font-black text-slate-900">{printRmaData.customerName}</span></div>
                              <div className="flex"><span className="w-20 font-bold text-slate-500">電話:</span> <span className="font-mono font-bold text-slate-800">{printRmaData.phone}</span></div>
                              <div className="flex"><span className="w-20 font-bold text-slate-500">E-Mail:</span> <span>{printRmaData.email || '無'}</span></div>
                              <div className="flex"><span className="w-20 font-bold text-slate-500">LINE ID:</span> <span>{printRmaData.lineId || '無'}</span></div>
                              <div className="flex"><span className="w-20 font-bold text-slate-500">地址:</span> <span className="leading-relaxed">{printRmaData.address}</span></div>
                          </div>
                      </div>
                      <div className="border border-slate-300 rounded-xl p-5">
                          <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-4 border-b border-slate-100 pb-2">設備資訊 Device</h3>
                          <div className="space-y-3 text-sm">
                              <div className="flex"><span className="w-20 font-bold text-slate-500">產品系列:</span> <span>{printRmaData.productCategory}</span></div>
                              <div className="flex"><span className="w-20 font-bold text-slate-500">產品機型:</span> <span className="font-black text-slate-900">{printRmaData.productModel}</span></div>
                              <div className="flex"><span className="w-20 font-bold text-slate-500">產品序號:</span> <span className="font-mono font-bold text-slate-800">{printRmaData.sn}</span></div>
                              <div className="flex"><span className="w-20 font-bold text-slate-500">購買日期:</span> <span className="font-bold text-slate-800">{printRmaData.purchaseDate || '未提供'}</span></div>
                              <div className="flex"><span className="w-20 font-bold text-slate-500">保固狀態:</span> <span className="font-bold">{printRmaData.warrantyStatus || '待確認'}</span></div>
                              <div className="flex"><span className="w-20 font-bold text-slate-500">外觀狀況:</span> <span>{printRmaData.appearance || '未提供'}</span></div>
                              <div className="flex"><span className="w-20 font-bold text-slate-500">隨附配件:</span> <span>{printRmaData.accessories || '無附件'}</span></div>
                          </div>
                      </div>
                  </div>

                  {/* 故障狀況 */}
                  <div className="border border-slate-300 rounded-xl p-5 mb-6">
                      <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-4 border-b border-slate-100 pb-2">客述故障狀況 Issue Description</h3>
                      <div className="space-y-3 text-sm">
                          <div className="flex"><span className="w-20 font-bold text-slate-500">故障類別:</span> <span className="font-bold text-rose-600">[{printRmaData.issueCategory}] {printRmaData.issueType}</span></div>
                          <div>
                              <span className="block font-bold text-slate-500 mb-1">詳細說明:</span>
                              <div className="bg-slate-50 p-4 rounded-lg border border-slate-100 min-h-[80px] whitespace-pre-wrap leading-relaxed">
                                  {printRmaData.issue || '客戶未提供詳細說明'}
                              </div>
                          </div>
                      </div>
                  </div>

                  {/* 維修紀錄 */}
                  <div className="border border-slate-300 rounded-xl p-5 mb-6">
                      <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-4 border-b border-slate-100 pb-2">檢修與處置紀錄 Repair Notes</h3>
                      <div className="space-y-3 text-sm">
                          <div className="grid grid-cols-2 gap-4 mb-2">
                              <div className="flex"><span className="w-20 font-bold text-slate-500">檢修人員:</span> <span className="font-black">{printRmaData.assignedEngineer || '未指派'}</span></div>
                              <div className="flex"><span className="w-20 font-bold text-slate-500">完修時間:</span> <span className="font-mono">{printRmaData.completedAt || '-'}</span></div>
                          </div>
                          <div className="flex"><span className="w-20 font-bold text-slate-500">耗用料件:</span> <span className="flex-1 font-bold">{printRmaData.partsUsed || '無紀錄'}</span></div>
                          <div>
                              <span className="block font-bold text-slate-500 mb-1 mt-2">處置說明:</span>
                              <div className="bg-slate-50 p-4 rounded-lg border border-slate-100 min-h-[120px] whitespace-pre-wrap leading-relaxed">
                                  {printRmaData.repairNotes || '尚未填寫維修紀錄。'}
                              </div>
                          </div>
                      </div>
                  </div>

                  {/* 報價與帳務 */}
                  <div className="border border-slate-300 rounded-xl p-5 mb-6">
                      <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-4 border-b border-slate-100 pb-2">報價與帳務資訊 Billing & Invoice</h3>
                      <div className="flex justify-between text-sm">
                          <div className="flex flex-col space-y-3">
                              <div className="flex"><span className="w-20 font-bold text-slate-500">維修報價:</span> <span className="font-black text-lg text-slate-900 leading-none">NT$ {printRmaData.repairCost || 0}</span></div>
                              <div className="flex"><span className="w-20 font-bold text-slate-500">付款方式:</span> <span className="font-bold">{printRmaData.paymentMethod || '未確認/未付款'}</span></div>
                          </div>
                          <div className="flex flex-col space-y-3">
                              <div className="flex"><span className="w-20 font-bold text-slate-500">發票類型:</span> <span className="font-bold">{printRmaData.invoiceType || '未開立'}</span></div>
                              <div className="flex"><span className="w-20 font-bold text-slate-500">發票號碼:</span> <span className="font-mono font-bold">{printRmaData.invoiceNumber || '-'}</span></div>
                          </div>
                      </div>
                  </div>
                  
                  {/* 簽名欄 */}
                  <div className="grid grid-cols-2 gap-8 mt-12 pt-8 border-t-2 border-slate-800">
                      <div>
                          <div className="text-sm font-bold text-slate-500 mb-12">客戶簽收 (Customer Signature)：</div>
                          <div className="border-b border-slate-400"></div>
                          <div className="text-xs text-slate-400 mt-2">日期：　　年　　月　　日</div>
                      </div>
                      <div>
                          <div className="text-sm font-bold text-slate-500 mb-12">工程師簽章 (Engineer Signature)：</div>
                          <div className="border-b border-slate-400"></div>
                          <div className="text-xs text-slate-400 mt-2">日期：　　年　　月　　日</div>
                      </div>
                  </div>

              </div>
            </div>
          </div>
      )}

      {/* 帳號刪除確認彈窗 */}
      {accountDeleteConfirmId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[300] p-4 print:hidden">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-xs flex flex-col p-8 text-center animate-in zoom-in duration-200">
            <AlertCircle className="mx-auto text-rose-500 mb-4" size={48} />
            <h3 className="text-xl font-black mb-2 text-slate-800">確認刪除帳號？</h3>
            <p className="text-slate-500 text-xs mb-8">此操作無法復原，請確認是否要刪除此帳號。</p>
            <div className="flex space-x-3">
              <button onClick={() => setAccountDeleteConfirmId(null)} className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold hover:bg-slate-200 transition-colors">
                取消
              </button>
              <button onClick={confirmDeleteAccount} className="flex-1 py-3 bg-rose-600 text-white rounded-xl font-bold hover:bg-rose-700 shadow-lg shadow-rose-100 transition-all">
                確定刪除
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 批次帳號刪除確認彈窗 */}
      {isBatchDeleteConfirmOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[300] p-4 print:hidden">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm flex flex-col p-8 text-center animate-in zoom-in duration-200">
            <AlertCircle className="mx-auto text-rose-500 mb-4" size={48} />
            <h3 className="text-xl font-black mb-2 text-slate-800">確認批次刪除帳號？</h3>
            <p className="text-slate-500 text-sm mb-8">即將永久刪除選取的 <span className="font-bold text-rose-600">{selectedAccounts.length}</span> 筆帳號，此操作無法復原，確定執行？</p>
            <div className="flex space-x-3">
              <button onClick={() => setIsBatchDeleteConfirmOpen(false)} className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold hover:bg-slate-200 transition-colors">
                取消
              </button>
              <button onClick={confirmBatchDeleteAccount} className="flex-1 py-3 bg-rose-600 text-white rounded-xl font-bold hover:bg-rose-700 shadow-lg shadow-rose-100 transition-all">
                確定批次刪除
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 案件刪除確認彈窗 */}
      {deleteConfirmId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[200] p-4 print:hidden">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-xs flex flex-col p-8 text-center animate-in zoom-in duration-200">
            <AlertCircle className="mx-auto text-rose-500 mb-4" size={48} />
            <h3 className="text-xl font-black mb-2 text-slate-800">確認刪除？</h3>
            <p className="text-slate-500 text-xs mb-8">此操作無法復原，請確認是否要刪除此報修單。</p>
            <div className="flex space-x-3">
              <button onClick={() => setDeleteConfirmId(null)} className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold hover:bg-slate-200 transition-colors">
                取消
              </button>
              <button onClick={confirmDelete} className="flex-1 py-3 bg-rose-600 text-white rounded-xl font-bold hover:bg-rose-700 shadow-lg shadow-rose-100 transition-all">
                確定刪除
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 批次工單刪除確認彈窗 */}
      {isBatchRmaDeleteConfirmOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[300] p-4 print:hidden">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm flex flex-col p-8 text-center animate-in zoom-in duration-200">
            <AlertCircle className="mx-auto text-rose-500 mb-4" size={48} />
            <h3 className="text-xl font-black mb-2 text-slate-800">確認批次刪除工單？</h3>
            <p className="text-slate-500 text-sm mb-8">即將永久刪除選取的 <span className="font-bold text-rose-600">{selectedRmas.length}</span> 筆工單，此操作無法復原，確定執行？</p>
            <div className="flex space-x-3">
              <button onClick={() => setIsBatchRmaDeleteConfirmOpen(false)} className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold hover:bg-slate-200 transition-colors">
                取消
              </button>
              <button onClick={confirmBatchDeleteRma} className="flex-1 py-3 bg-rose-600 text-white rounded-xl font-bold hover:bg-rose-700 shadow-lg shadow-rose-100 transition-all">
                確定批次刪除
              </button>
            </div>
          </div>
        </div>
      )}

      {/* KPI 報表彈窗 */}
      {isKpiModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[200] p-4 print:hidden">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl overflow-hidden animate-in zoom-in duration-200">
            <div className="bg-purple-700 p-5 text-white flex justify-between items-center">
              <h3 className="font-bold flex items-center text-lg tracking-wider"><TrendingUp className="mr-2" size={20}/> 維修團隊 KPI 績效統計</h3>
              <div className="flex items-center space-x-3">
                <select 
                  className="bg-purple-800 border border-purple-600 text-white text-sm rounded-lg px-3 py-1.5 outline-none focus:ring-2 focus:ring-purple-400"
                  value={kpiTimeRange}
                  onChange={e => setKpiTimeRange(e.target.value)}
                >
                  <option value="today">當日</option>
                  <option value="month">當月</option>
                  <option value="year">整年</option>
                  <option value="all">歷史全部</option>
                  <option value="custom">自訂區間</option>
                </select>
                {kpiTimeRange === 'custom' && (
                  <div className="flex items-center space-x-1 bg-purple-800 p-1 rounded-lg border border-purple-600">
                    <input type="date" className="bg-transparent text-white text-xs outline-none px-1 cursor-pointer" value={kpiStartDate} onChange={e => setKpiStartDate(e.target.value)} />
                    <span className="text-white text-xs">-</span>
                    <input type="date" className="bg-transparent text-white text-xs outline-none px-1 cursor-pointer" value={kpiEndDate} onChange={e => setKpiEndDate(e.target.value)} />
                  </div>
                )}
                <button onClick={exportKpiExcel} className="bg-white text-purple-700 px-3 py-1.5 rounded-lg text-sm font-bold flex items-center hover:bg-purple-50 transition-colors shadow-sm">
                  <Download size={14} className="mr-1"/> 匯出
                </button>
                <button onClick={() => setIsKpiModalOpen(false)} className="hover:bg-purple-600 p-1.5 rounded-full transition-colors ml-2"><X size={20}/></button>
              </div>
            </div>
            <div className="p-6">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="p-3 text-xs font-black text-slate-500 uppercase tracking-widest">工程師姓名</th>
                    <th className="p-3 text-xs font-black text-slate-500 uppercase tracking-widest text-center">總指派件數</th>
                    <th className="p-3 text-xs font-black text-orange-500 uppercase tracking-widest text-center">檢修中</th>
                    <th className="p-3 text-xs font-black text-teal-600 uppercase tracking-widest text-center">已完修結案</th>
                    <th className="p-3 text-xs font-black text-indigo-600 uppercase tracking-widest text-right">平均完修工時</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {kpiStats.map(stat => (
                    <tr key={stat.eng} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 text-sm font-bold flex items-center text-slate-800"><User size={14} className="mr-2 text-slate-400"/>{stat.eng}</td>
                      <td className="p-3 text-sm text-center font-bold text-slate-600">{stat.total}</td>
                      <td className="p-3 text-sm text-center font-bold text-orange-500">{stat.pending}</td>
                      <td className="p-3 text-sm text-center font-black text-teal-600">{stat.completed}</td>
                      <td className="p-3 text-sm text-right font-mono font-bold text-indigo-600">{stat.avgHours > 0 ? `${stat.avgHours} 小時` : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-4 bg-slate-50 text-center text-xs text-slate-400 border-t border-slate-200 font-bold tracking-widest">
              平均完修工時 = (完修時間 - 派件時間) / 完修件數
            </div>
          </div>
        </div>
      )}

      {/* 系統參數設定彈窗 */}
      {isSettingsOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[200] p-4 print:hidden">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in duration-200">
            <div className="bg-slate-800 p-5 text-white flex justify-between items-center">
              <h3 className="font-bold flex items-center text-lg tracking-wider"><Settings className="mr-2" size={20}/> 系統參數設定</h3>
              <button onClick={() => setIsSettingsOpen(false)} className="hover:bg-slate-700 p-1.5 rounded-full transition-colors"><X size={20}/></button>
            </div>
            
            <div className="flex border-b border-slate-200 bg-slate-50 overflow-x-auto">
              <button onClick={() => setActiveSettingTab('engineers')} className={`flex-1 py-3 px-4 whitespace-nowrap text-sm font-black transition-colors ${activeSettingTab === 'engineers' ? 'text-indigo-600 border-b-2 border-indigo-600 bg-white' : 'text-slate-400 hover:text-slate-600'}`}>維修工程師</button>
              <button onClick={() => setActiveSettingTab('cs_staff')} className={`flex-1 py-3 px-4 whitespace-nowrap text-sm font-black transition-colors ${activeSettingTab === 'cs_staff' ? 'text-indigo-600 border-b-2 border-indigo-600 bg-white' : 'text-slate-400 hover:text-slate-600'}`}>客服人員</button>
              <button onClick={() => setActiveSettingTab('appearance')} className={`flex-1 py-3 px-4 whitespace-nowrap text-sm font-black transition-colors ${activeSettingTab === 'appearance' ? 'text-indigo-600 border-b-2 border-indigo-600 bg-white' : 'text-slate-400 hover:text-slate-600'}`}>外觀狀況</button>
              <button onClick={() => setActiveSettingTab('accessories')} className={`flex-1 py-3 px-4 whitespace-nowrap text-sm font-black transition-colors ${activeSettingTab === 'accessories' ? 'text-indigo-600 border-b-2 border-indigo-600 bg-white' : 'text-slate-400 hover:text-slate-600'}`}>隨附配件</button>
              <button onClick={() => setActiveSettingTab('models')} className={`flex-1 py-3 px-4 whitespace-nowrap text-sm font-black transition-colors ${activeSettingTab === 'models' ? 'text-indigo-600 border-b-2 border-indigo-600 bg-white' : 'text-slate-400 hover:text-slate-600'}`}>產品機型</button>
              <button onClick={() => setActiveSettingTab('issues')} className={`flex-1 py-3 px-4 whitespace-nowrap text-sm font-black transition-colors ${activeSettingTab === 'issues' ? 'text-indigo-600 border-b-2 border-indigo-600 bg-white' : 'text-slate-400 hover:text-slate-600'}`}>故障類別</button>
              <button onClick={() => setActiveSettingTab('customer_notes')} className={`flex-1 py-3 px-4 whitespace-nowrap text-sm font-black transition-colors ${activeSettingTab === 'customer_notes' ? 'text-indigo-600 border-b-2 border-indigo-600 bg-white' : 'text-slate-400 hover:text-slate-600'}`}>報修注意事項</button>
            </div>

            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                  {['engineers', 'cs_staff', 'appearance', 'accessories'].includes(activeSettingTab) ? (
                      activeSettingTab === 'engineers' ? '工程師名單管理' : 
                      activeSettingTab === 'cs_staff' ? '客服人員名單管理' : 
                      activeSettingTab === 'appearance' ? '外觀狀況選項管理' : '隨附配件選項管理'
                  ) : (activeSettingTab === 'customer_notes' ? '報修注意事項設定' : '分類與項目管理')}
                </span>
                {activeSettingTab !== 'customer_notes' && (
                  <div className="flex space-x-2">
                    <label className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-emerald-100 transition-colors cursor-pointer flex items-center shadow-sm">
                      <Upload size={14} className="mr-1"/> 批次匯入
                      <input type="file" accept=".xlsx, .xls" className="hidden" onChange={handleImportSettingsExcel} />
                    </label>
                    <button onClick={handleExportSettingsExcel} className="bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-blue-100 transition-colors flex items-center shadow-sm">
                      <Download size={14} className="mr-1"/> 匯出 Excel
                    </button>
                  </div>
                )}
              </div>

              {activeSettingTab === 'customer_notes' ? (
                <div className="space-y-4">
                  <textarea
                    className="w-full border-2 border-slate-200 p-4 rounded-xl focus:border-indigo-500 outline-none text-sm text-slate-700 transition-colors resize-none leading-relaxed min-h-[200px] shadow-sm"
                    value={notesInput}
                    onChange={(e) => setNotesInput(e.target.value)}
                    placeholder="請輸入要顯示給客戶看的報修注意事項..."
                  />
                  <div className="flex justify-end">
                    <button onClick={handleSaveNotes} className="bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-indigo-700 shadow-sm transition-all active:scale-[0.98]">
                      儲存注意事項
                    </button>
                  </div>
                </div>
              ) : ['engineers', 'cs_staff', 'appearance', 'accessories'].includes(activeSettingTab) ? (
                <>
                  <div className="flex space-x-2 mb-6">
                    <input 
                      className="flex-1 border-2 border-slate-200 p-3 rounded-xl text-sm focus:border-indigo-500 outline-none transition-colors" 
                      placeholder={activeSettingTab === 'engineers' ? "新增工程師名稱..." : 
                                 activeSettingTab === 'cs_staff' ? "新增客服人員名稱..." : 
                                 activeSettingTab === 'appearance' ? "新增外觀狀況..." : "新增隨附配件..."}
                      value={newItemName}
                      onChange={e=>setNewItemName(e.target.value)}
                    />
                    <button onClick={handleAddItem} className="bg-indigo-600 text-white px-5 py-3 rounded-xl font-bold hover:bg-indigo-700 shadow-sm transition-all active:scale-[0.98]">
                      新增
                    </button>
                  </div>
                  <div className="space-y-3 max-h-[40vh] overflow-y-auto pr-2">
                    {(() => {
                      const currentList = activeSettingTab === 'engineers' ? engineers : 
                                          activeSettingTab === 'cs_staff' ? csStaff : 
                                          activeSettingTab === 'appearance' ? appearanceOptions : accessoryOptions;
                      return Array.isArray(currentList) && currentList.map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between p-4 bg-white rounded-xl border border-slate-200 shadow-sm hover:border-indigo-300 transition-all group">
                          {editingItemIdx === idx ? (
                            <div className="flex-1 flex space-x-2">
                              <input 
                                className="flex-1 border-2 border-indigo-200 p-2 text-sm rounded-lg outline-none focus:border-indigo-500" 
                                autoFocus
                                value={editingItemVal} 
                                onChange={e=>setEditingItemVal(e.target.value)}
                              />
                              <button onClick={() => handleRenameItem(item)} className="text-emerald-600 p-2 hover:bg-emerald-50 rounded-lg transition-colors"><Check size={18}/></button>
                              <button onClick={() => setEditingItemIdx(null)} className="text-slate-400 p-2 hover:bg-slate-100 rounded-lg transition-colors"><X size={18}/></button>
                            </div>
                          ) : (
                            <>
                              <span className="font-bold text-slate-700 flex items-center">
                                {activeSettingTab === 'engineers' || activeSettingTab === 'cs_staff' ? <User size={16} className="mr-2 text-slate-400"/> :
                                 activeSettingTab === 'appearance' ? <Eye size={16} className="mr-2 text-slate-400"/> : <Package size={16} className="mr-2 text-slate-400"/>}
                                {item}
                              </span>
                              <div className="flex space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button onClick={() => { setEditingItemIdx(idx); setEditingItemVal(item); }} className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"><Edit size={16}/></button>
                                <button onClick={() => setSettingDeleteConfirm({type: activeSettingTab, value: item})} className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"><Trash2 size={16}/></button>
                              </div>
                            </>
                          )}
                        </div>
                      ));
                    })()}
                    {(() => {
                      const currentList = activeSettingTab === 'engineers' ? engineers : 
                                          activeSettingTab === 'cs_staff' ? csStaff : 
                                          activeSettingTab === 'appearance' ? appearanceOptions : accessoryOptions;
                      return (!Array.isArray(currentList) || currentList.length === 0) && <p className="text-center text-slate-400 py-10 font-bold italic">目前沒有資料</p>;
                    })()}
                  </div>
                </>
              ) : (
                <>
                  <div className="flex space-x-2 mb-6">
                    <input 
                      className="flex-1 border-2 border-slate-200 p-3 rounded-xl text-sm focus:border-indigo-500 outline-none transition-colors" 
                      placeholder={`新增${activeSettingTab === 'models' ? '產品機型' : '故障類別'}系列分類...`}
                      value={newCategoryName}
                      onChange={e=>setNewCategoryName(e.target.value)}
                    />
                    <button onClick={handleAddCategory} className="bg-indigo-600 text-white px-5 py-3 rounded-xl font-bold hover:bg-indigo-700 shadow-sm transition-all active:scale-[0.98]">
                      新增系列
                    </button>
                  </div>
                  <div className="space-y-4 max-h-[40vh] overflow-y-auto pr-2">
                    {(Array.isArray(activeSettingTab === 'models' ? productModels : issueTypes) ? (activeSettingTab === 'models' ? productModels : issueTypes) : []).map((group, gIdx) => (
                      <div key={gIdx} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
                        <div className="flex justify-between items-center border-b border-slate-100 pb-3 mb-3">
                            <h4 className="font-black text-indigo-700 text-base flex items-center"><List size={16} className="mr-2 text-indigo-400"/> {group.category}</h4>
                            <button onClick={() => setSettingDeleteConfirm({type: 'category', value: group.category, gIdx})} className="text-rose-500 hover:bg-rose-50 p-1.5 rounded-lg transition-colors" title="刪除整個系列"><Trash2 size={16}/></button>
                        </div>
                        <div className="flex space-x-2 mb-3">
                            <input 
                              className="flex-1 border-2 border-slate-100 p-2 rounded-lg text-xs outline-none focus:border-indigo-400 bg-slate-50"
                              placeholder={`新增「${group.category}」下的項目...`}
                              value={newItemInputs[gIdx] || ''}
                              onChange={e => setNewItemInputs({...newItemInputs, [gIdx]: e.target.value})}
                              onKeyDown={(e) => { if(e.key === 'Enter') handleAddItemToGroup(gIdx); }}
                            />
                            <button onClick={() => handleAddItemToGroup(gIdx)} className="bg-slate-800 text-white px-4 rounded-lg text-xs font-bold hover:bg-slate-700 shadow-sm">加入</button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {Array.isArray(group.items) && group.items.map((item, iIdx) => (
                              <span key={iIdx} className="bg-slate-50 border border-slate-200 text-slate-700 px-3 py-1.5 rounded-lg flex items-center text-xs font-bold shadow-sm">
                                  {item}
                                  <button onClick={() => setSettingDeleteConfirm({type: 'item', value: item, gIdx, iIdx})} className="ml-2 text-slate-400 hover:text-rose-500 transition-colors"><X size={14}/></button>
                              </span>
                            ))}
                            {(!Array.isArray(group.items) || group.items.length === 0) && <span className="text-xs text-slate-400 italic py-1.5">尚無項目</span>}
                        </div>
                      </div>
                    ))}
                    {(!Array.isArray(activeSettingTab === 'models' ? productModels : issueTypes) || (activeSettingTab === 'models' ? productModels : issueTypes).length === 0) && <p className="text-center text-slate-400 py-10 font-bold italic">目前沒有資料</p>}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 系統設定的移除確認子彈窗 */}
          {settingDeleteConfirm && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[300] p-4 print:hidden">
              <div className="bg-white rounded-3xl shadow-2xl w-full max-w-xs flex flex-col p-8 text-center animate-in zoom-in duration-200">
                <AlertCircle className="mx-auto text-rose-500 mb-4" size={48} />
                <h3 className="text-xl font-black mb-2 text-slate-800">確認移除？</h3>
                <p className="text-slate-500 text-xs mb-8">確定要移除「{settingDeleteConfirm.value}」嗎？{settingDeleteConfirm.type === 'category' ? '分類下的所有項目也會一併刪除。' : '移除後將無法於選單中選擇。'}</p>
                <div className="flex space-x-3">
                  <button onClick={() => setSettingDeleteConfirm(null)} className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold hover:bg-slate-200 transition-colors">
                    取消
                  </button>
                  <button onClick={executeRemoveItem} className="flex-1 py-3 bg-rose-600 text-white rounded-xl font-bold hover:bg-rose-700 shadow-lg shadow-rose-100 transition-all">
                    確定移除
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 手動建檔彈窗 Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[150] p-4 print:hidden">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh] animate-in zoom-in duration-200 overflow-hidden">
            <div className="flex justify-between items-center p-6 border-b border-slate-100 shrink-0">
              <h3 className="text-xl font-bold flex items-center text-slate-800 tracking-tight">
                <UserPlus className="mr-3 text-orange-500" size={24}/> 手動建檔報修單
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors p-1.5 rounded-full hover:bg-slate-100"><X size={20}/></button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              <form id="manual-add-form" onSubmit={handleManualSubmit} className="space-y-5">
                <div className="bg-orange-50 p-5 rounded-2xl border border-orange-100">
                  <label className="block text-xs font-black text-orange-600 uppercase tracking-widest mb-2">來程物流單號 (選填)</label>
                  <input className="w-full border-2 border-orange-200 p-3 rounded-xl text-sm focus:ring-2 focus:ring-orange-200 outline-none transition-all font-mono" value={addFormData.inboundTracking} onChange={e=>setAddFormData({...addFormData, inboundTracking: e.target.value})} placeholder="若客人已寄出，可在此直接填寫" />
                </div>
                <div className="grid grid-cols-2 gap-5">
                  <div><label className="block text-xs font-bold text-slate-500 mb-1">姓名</label><input className="w-full border-2 border-slate-200 p-3 rounded-xl text-sm focus:border-indigo-500 outline-none transition-colors" required value={addFormData.customerName} onChange={e=>setAddFormData({...addFormData, customerName: e.target.value})} /></div>
                  <div><label className="block text-xs font-bold text-slate-500 mb-1">聯絡電話</label><input className="w-full border-2 border-slate-200 p-3 rounded-xl text-sm focus:border-indigo-500 outline-none transition-colors" required value={addFormData.phone} onChange={e=>setAddFormData({...addFormData, phone: e.target.value})} /></div>
                </div>
                <div className="grid grid-cols-2 gap-5">
                  <div><label className="block text-xs font-bold text-slate-500 mb-1">E-Mail (選填)</label><input type="email" className="w-full border-2 border-slate-200 p-3 rounded-xl text-sm focus:border-indigo-500 outline-none transition-colors" placeholder="選填" value={addFormData.email} onChange={e=>setAddFormData({...addFormData, email: e.target.value})} /></div>
                  <div><label className="block text-xs font-bold text-slate-500 mb-1">LINE ID</label><input className="w-full border-2 border-slate-200 p-3 rounded-xl text-sm focus:border-indigo-500 outline-none transition-colors" placeholder="選填" value={addFormData.lineId} onChange={e=>setAddFormData({...addFormData, lineId: e.target.value})} /></div>
                </div>
                <div><label className="block text-xs font-bold text-slate-500 mb-1">完整收件地址</label><input className="w-full border-2 border-slate-200 p-3 rounded-xl text-sm focus:border-indigo-500 outline-none transition-colors" required value={addFormData.address} onChange={e=>setAddFormData({...addFormData, address: e.target.value})} /></div>
                
                <div className="grid grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">產品系列</label>
                    <select 
                      required 
                      className="w-full border-2 border-slate-200 p-3 rounded-xl bg-white text-sm focus:border-indigo-500 outline-none transition-colors"
                      value={addFormData.productCategory}
                      onChange={e => setAddFormData({...addFormData, productCategory: e.target.value, productModel: '', issueCategory: '', issueType: ''})}
                    >
                      <option value="" disabled>請選擇系列</option>
                      {productModels.map(m => <option key={m.category} value={m.category}>{m.category}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">產品機型</label>
                    <select 
                      required 
                      disabled={!addFormData.productCategory}
                      className="w-full border-2 border-slate-200 p-3 rounded-xl bg-white text-sm focus:border-indigo-500 outline-none transition-colors disabled:bg-slate-50"
                      value={addFormData.productModel}
                      onChange={e => setAddFormData({...addFormData, productModel: e.target.value})}
                    >
                      <option value="" disabled>{addFormData.productCategory ? '請選擇機型' : '請先選系列'}</option>
                      {productModels.find(m => m.category === addFormData.productCategory)?.items.map(item => <option key={item} value={item}>{item}</option>)}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">機器序號(SN)</label>
                    <input className="w-full border-2 border-slate-200 p-3 rounded-xl text-sm font-mono focus:border-indigo-500 outline-none transition-colors" required value={addFormData.sn} onChange={e=>setAddFormData({...addFormData, sn: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">購買日期(選填)</label>
                    <input type="date" className="w-full border-2 border-slate-200 p-3 rounded-xl text-sm text-slate-700 focus:border-indigo-500 outline-none transition-colors" value={addFormData.purchaseDate} onChange={e=>setAddFormData({...addFormData, purchaseDate: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">保固狀態</label>
                    <select 
                      className="w-full border-2 border-slate-200 p-3 rounded-xl bg-white text-sm focus:border-indigo-500 outline-none transition-colors"
                      value={addFormData.warrantyStatus}
                      onChange={e => setAddFormData({...addFormData, warrantyStatus: e.target.value})}
                    >
                      {WARRANTY_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                  </div>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-2">外觀狀況勾選</label>
                    <div className="flex flex-wrap gap-2">
                        {(appearanceOptions || []).map(opt => (
                            <label key={opt} className="flex items-center space-x-1 cursor-pointer">
                                <input type="checkbox" className="accent-indigo-600 w-4 h-4" checked={addFormData.appearance.includes(opt)} onChange={() => setAddFormData({...addFormData, appearance: toggleArrayItem(addFormData.appearance, opt)})} />
                                <span className="text-sm text-slate-700">{opt}</span>
                            </label>
                        ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-2">隨附配件勾選</label>
                    <div className="flex flex-wrap gap-2">
                        {(accessoryOptions || []).map(opt => (
                            <label key={opt} className="flex items-center space-x-1 cursor-pointer">
                                <input type="checkbox" className="accent-indigo-600 w-4 h-4" checked={addFormData.accessories.includes(opt)} onChange={() => setAddFormData({...addFormData, accessories: toggleArrayItem(addFormData.accessories, opt)})} />
                                <span className="text-sm text-slate-700">{opt}</span>
                            </label>
                        ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">故障類別</label>
                    <select 
                      required 
                      disabled={!addFormData.productCategory}
                      className="w-full border-2 border-slate-200 p-3 rounded-xl bg-white text-sm disabled:bg-slate-50"
                      value={addFormData.issueCategory}
                      onChange={e => setAddFormData({...addFormData, issueCategory: e.target.value, issueType: ''})}
                    >
                      <option value="" disabled>請選擇</option>
                      {addAllowedIssues.map(it => <option key={it.category} value={it.category}>{it.category}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">故障項目</label>
                    <select 
                      required 
                      disabled={!addFormData.issueCategory}
                      className="w-full border-2 border-slate-200 p-3 rounded-xl bg-white text-sm disabled:bg-slate-50"
                      value={addFormData.issueType}
                      onChange={e => setAddFormData({...addFormData, issueType: e.target.value})}
                    >
                      <option value="" disabled>請選擇</option>
                      {issueTypes.find(it => it.category === addFormData.issueCategory)?.items.map(item => <option key={item} value={item}>{item}</option>)}
                    </select>
                  </div>
                </div>
                
                <div className="bg-rose-50 p-4 rounded-xl border border-rose-100">
                  <label className="flex items-center space-x-2 cursor-pointer w-max">
                    <input type="checkbox" className="w-5 h-5 text-rose-600 rounded focus:ring-rose-500 accent-rose-600" checked={addFormData.isUrgent} onChange={e=>setAddFormData({...addFormData, isUrgent: e.target.checked})} />
                    <span className="text-sm font-bold text-rose-600 flex items-center"><AlertCircle size={18} className="mr-1.5"/> 標記為急件維修</span>
                  </label>
                </div>

                <div><label className="block text-xs font-bold text-slate-500 mb-1">狀況描述</label><textarea className="w-full border-2 border-slate-200 p-3 rounded-xl mt-1 text-sm h-20 outline-none focus:ring-2 focus:ring-indigo-100 resize-none" value={addFormData.issue} onChange={e=>setAddFormData({...addFormData, issue: e.target.value})} /></div>
              </form>
            </div>
            <div className="p-5 border-t border-slate-100 flex justify-end space-x-3 bg-slate-50 shrink-0">
              <button onClick={() => setIsAddModalOpen(false)} className="bg-white border-2 border-slate-200 text-slate-600 px-6 py-3 rounded-xl font-bold hover:bg-slate-100 transition-colors">取消</button>
              <button form="manual-add-form" type="submit" className="bg-orange-600 text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-orange-100 hover:bg-orange-700 transition-all active:scale-[0.98]">確認建檔</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

// --- 倉管端功能 ---
const WarehouseView = ({ ctx }) => {
  const { rmas, saveRma, showMessage, handleImportExcel, engineers } = ctx;
  const [scanInput, setScanInput] = useState('');
  const [message, setMessage] = useState(null);
  const [outboundManualInput, setOutboundManualInput] = useState({});
  const [dailyModal, setDailyModal] = useState({ show: false, type: 'inbound' }); 
  const [printData, setPrintData] = useState(null); 
  const [batchModalOpen, setBatchModalOpen] = useState(false); 
  const [scanMode, setScanMode] = useState('inbound'); // inbound | engineer_claim
  
  const executeWarehousePrint = () => {
      if (!printData) return;
      const originalTitle = document.title;
      document.title = `物流標籤_${queryDate.replace(/-/g, '')}`;
      window.print();
      setTimeout(() => { document.title = originalTitle; }, 1000);
  };

  const [batchInputs, setBatchInputs] = useState({}); 
  const [queryDate, setQueryDate] = useState(new Date().toISOString().split('T')[0]);
  const inputRef = useRef(null);

  useEffect(() => {
    if(inputRef.current && !printData) inputRef.current.focus();
  }, [printData, scanMode]);

  const handleScan = async (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const code = scanInput.trim().toUpperCase();
      let found = false;

      const rmaToUpdate = rmas.find(r => 
        r.inboundTracking?.toUpperCase() === code || 
        r.outboundTracking?.toUpperCase() === code || 
        r.id.toUpperCase() === code
      );

      if (rmaToUpdate) {
        let updated = null;
        
        if (scanMode === 'inbound') {
            if ([1, 2].includes(rmaToUpdate.status)) {
                updated = { ...rmaToUpdate, status: 3, receivedAt: new Date().toLocaleString() };
                found = true;
            } else if (rmaToUpdate.status === 6) {
                updated = { ...rmaToUpdate, status: 7, shippedDate: new Date().toLocaleDateString() };
                found = true;
            }
        } else if (scanMode === 'engineer_claim') {
            if (rmaToUpdate.status === 3) {
                updated = { 
                    ...rmaToUpdate, 
                    status: 8, // 轉移至待分配
                    assignedEngineer: null, // 清空負責工程師，進入全域待分配池
                    transferDate: new Date().toLocaleString(), 
                    transferTimestamp: Date.now() 
                };
                found = true;
            } else {
                setMessage({ type: 'error', text: `此案件無法移交工程部 (目前: ${STATUS_MAP[rmaToUpdate.status].text})` });
                setScanInput('');
                return;
            }
        }

        if (updated) {
          await saveRma(updated);
          setMessage({ type: 'success', text: `掃碼作業成功！單號: ${updated.id} ${scanMode === 'engineer_claim' ? '(已移交工程部待分配)' : ''}` });
        } else if (scanMode === 'inbound') {
          setMessage({ type: 'error', text: `案件狀態不符 (目前: ${STATUS_MAP[rmaToUpdate.status].text})` });
        }
      } else {
        setMessage({ type: 'error', text: '找不到對應的單號，請確認是否為系統單號！' });
      }
      
      setScanInput('');
    }
  };

  const handleAutoShip = async (id) => {
      const hctNumber = Math.floor(1000000000 + Math.random() * 9000000000).toString();
      const rmaToUpdate = rmas.find(r => r.id === id);
      if (rmaToUpdate) {
         await saveRma({ ...rmaToUpdate, outboundTracking: hctNumber });
         setMessage({ type: 'success', text: `已產生出貨物流單：${hctNumber}` });
      }
  };

  const handleManualShip = async (id) => {
      const code = outboundManualInput[id]?.trim();
      if (!code) {
          setMessage({ type: 'error', text: '請輸入回程物流單號' });
          return;
      }
      const rmaToUpdate = rmas.find(r => r.id === id);
      if (rmaToUpdate) {
         await saveRma({ ...rmaToUpdate, outboundTracking: code });
         setOutboundManualInput(prev => ({...prev, [id]: ''}));
         setMessage({ type: 'success', text: `手動綁定回程單號成功：${code}` });
      }
  };

  const formattedQueryDate = new Date(queryDate).toLocaleDateString();
  const dailyInboundRmas = rmas.filter(r => r.receivedAt && r.receivedAt.includes(formattedQueryDate));
  const dailyOutboundRmas = rmas.filter(r => r.shippedDate && r.shippedDate.includes(formattedQueryDate));
  const dailyTransferredRmas = rmas.filter(r => r.transferDate && r.transferDate.includes(formattedQueryDate));
  
  // 計算重複物流單號
  const trackingCounts = {};
  rmas.forEach(r => {
    if (r.inboundTracking && r.inboundTracking.trim() !== '') {
      const t = r.inboundTracking.trim().toUpperCase();
      trackingCounts[t] = (trackingCounts[t] || 0) + 1;
    }
    if (r.outboundTracking && r.outboundTracking.trim() !== '') {
      const t = r.outboundTracking.trim().toUpperCase();
      trackingCounts[t] = (trackingCounts[t] || 0) + 1;
    }
  });

  const isTrackingDuplicate = (tracking) => tracking && tracking.trim() !== '' && trackingCounts[tracking.trim().toUpperCase()] > 1;

  // 匯出 Excel
  const handleExportDailyExcel = async () => {
    try {
      const XLSX = await import('https://cdn.sheetjs.com/xlsx-0.20.0/package/xlsx.mjs');
      const type = dailyModal.type;
      
      let targetData, headers, rows, filename;
      
      if (type === 'engineer_claim') {
          targetData = dailyTransferredRmas;
          headers = ['RMA單號', '移交工程部時間', '客戶姓名', '產品型號', '故障類別', '故障描述'];
          rows = targetData.map(r => [r.id, r.transferDate, r.customerName, r.productModel, r.issueType, r.issue || '']);
          filename = `工程部移交紀錄_${queryDate.replace(/-/g, '')}.xlsx`;
      } else {
          const isInbound = type === 'inbound';
          targetData = isInbound ? dailyInboundRmas : dailyOutboundRmas;
          headers = ['RMA單號', isInbound ? '收件時間' : '出庫日期', '客戶姓名', '電話', '電子信箱', 'LINE ID', '收件地址', '產品型號', '物流單號'];
          rows = targetData.map(rma => [
            rma.id,
            isInbound ? rma.receivedAt : rma.shippedDate,
            rma.customerName,
            rma.phone,
            rma.email || '',
            rma.lineId || '',
            rma.address,
            rma.productModel,
            isInbound ? (rma.inboundTracking || '') : (rma.outboundTracking || '')
          ]);
          filename = `物流${isInbound ? '收件' : '出庫'}明細_${queryDate.replace(/-/g, '')}.xlsx`;
      }

      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Daily_Report");
      XLSX.writeFile(wb, filename);
      showMessage('Excel 匯出成功！');
    } catch(err) {
      showMessage('Excel 匯出失敗', 'error');
    }
  };

  // 匯入 Excel
  const handleImportDailyExcel = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const type = dailyModal.type;
    
    try {
      const XLSX = await import('https://cdn.sheetjs.com/xlsx-0.20.0/package/xlsx.mjs');
      const reader = new FileReader();
      reader.onload = async (event) => {
        const data = new Uint8Array(event.target.result);
        const workbook = XLSX.read(data, {type: 'array'});
        const ws = workbook.Sheets[workbook.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json(ws, {header: 1});
        
        if (json.length < 2) {
          showMessage("匯入失敗：檔案格式不正確或無資料", "error");
          return;
        }
        
        let updateCount = 0;
        const promises = json.slice(1).map(row => {
          const id = row[0]?.toString().trim();
          if (!id) return Promise.resolve();
          
          if (type === 'engineer_claim') {
              const existing = rmas.find(r => r.id === id && r.status === 3);
              if (existing) {
                  updateCount++;
                  return saveRma({ 
                      ...existing, 
                      status: 8, 
                      assignedEngineer: null, 
                      transferDate: new Date().toLocaleString(), 
                      transferTimestamp: Date.now() 
                  });
              }
          } else {
              const tracking = row[8]?.toString().trim(); 
              if (!tracking) return Promise.resolve();
              
              const existing = rmas.find(r => r.id === id);
              if (existing) {
                updateCount++;
                if (type === 'inbound') {
                  return saveRma({ ...existing, inboundTracking: tracking });
                } else {
                  return saveRma({ ...existing, outboundTracking: tracking });
                }
              }
          }
          return Promise.resolve();
        });
        
        await Promise.all(promises);
        setDailyModal({ show: false, type: 'inbound' }); 
        
        if (type === 'engineer_claim') {
            setMessage({ type: 'success', text: `成功批次移交 ${updateCount} 筆！` });
        } else {
            setMessage({ type: 'success', text: `成功匯入並更新 ${updateCount} 筆${type === 'inbound' ? '來程' : '回程'}物流單號！` });
        }
      };
      reader.readAsArrayBuffer(file);
    } catch(err) {
      setMessage({ type: 'error', text: 'Excel 匯入失敗' });
    }
    e.target.value = null;
  };

  const handleOpenPrint = () => {
    const readyToShip = rmas.filter(r => r.status === 6 && r.outboundTracking);
    if (readyToShip.length === 0) {
      setMessage({ type: 'error', text: '目前沒有已產生單號且等待出庫的項目可供列印！' });
      return;
    }
    setPrintData(readyToShip);
  };

  const handleBatchSave = async () => {
    let updatedCount = 0;
    const promises = [];
    rmas.forEach(rma => {
      const code = batchInputs[rma.id]?.trim();
      if (rma.status === 6 && !rma.outboundTracking && code) {
        updatedCount++;
        promises.push(saveRma({ ...rma, outboundTracking: code }));
      }
    });
    await Promise.all(promises);
    setBatchInputs({});
    setBatchModalOpen(false);
    if (updatedCount > 0) {
      setMessage({ type: 'success', text: `成功批次綁定 ${updatedCount} 筆物流單號！` });
    }
  };

  const handleBatchInputKeyDown = (e, index) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const nextInput = document.getElementById(`batch-input-${index + 1}`);
      if (nextInput) {
        nextInput.focus();
      } else {
        e.target.blur(); 
      }
    }
  };

  return (
    <>
      <div className={`grid grid-cols-1 md:grid-cols-2 gap-8 relative ${printData ? 'hidden' : 'block'} print:hidden`}>
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200 text-center flex flex-col justify-center items-center relative overflow-hidden">
          
          {/* 切換掃描模式 */}
          <div className="absolute top-0 left-0 w-full flex">
             <button 
                onClick={() => { setScanMode('inbound'); setScanInput(''); setMessage(null); }}
                className={`flex-1 py-3 text-xs font-black tracking-widest transition-all ${scanMode === 'inbound' ? 'bg-indigo-600 text-white shadow-md' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}
             >
                進出庫打卡作業
             </button>
             <button 
                onClick={() => { setScanMode('engineer_claim'); setScanInput(''); setMessage(null); }}
                className={`flex-1 py-3 text-xs font-black tracking-widest transition-all ${scanMode === 'engineer_claim' ? 'bg-orange-500 text-white shadow-md' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}
             >
                移交工程部 (待分配)
             </button>
          </div>

          <div className="mt-14 w-full px-6">
              {scanMode === 'inbound' ? (
                  <div className="flex items-center justify-center space-x-3 mb-6 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                     <span className="font-bold text-slate-600 text-sm">查詢日期：</span>
                     <input 
                       type="date" 
                       className="border-2 border-slate-200 p-2 rounded-xl text-sm outline-none focus:border-indigo-500 bg-white cursor-pointer"
                       value={queryDate}
                       onChange={(e) => setQueryDate(e.target.value)}
                     />
                  </div>
              ) : (
                  <div className="flex items-center justify-center space-x-3 mb-6 bg-orange-50 p-3 rounded-2xl border border-orange-100 w-full max-w-sm mx-auto">
                     <span className="font-bold text-orange-700 text-sm">查詢日期：</span>
                     <input 
                       type="date" 
                       className="border-2 border-orange-200 p-2 rounded-xl text-sm outline-none focus:border-orange-500 bg-white cursor-pointer"
                       value={queryDate}
                       onChange={(e) => setQueryDate(e.target.value)}
                     />
                  </div>
              )}
          </div>

          {scanMode === 'inbound' && (
              <div className="flex justify-center space-x-4 mb-6">
                <div 
                  onClick={() => setDailyModal({ show: true, type: 'inbound' })}
                  className="bg-indigo-50 text-indigo-700 px-5 py-3 rounded-2xl text-sm font-bold flex items-center shadow-sm cursor-pointer hover:bg-indigo-100 transition-colors border border-indigo-100"
                >
                  <Package className="w-5 h-5 mr-2" /> 收件入庫: {dailyInboundRmas.length}
                </div>
                <div 
                  onClick={() => setDailyModal({ show: true, type: 'outbound' })}
                  className="bg-teal-50 text-teal-700 px-5 py-3 rounded-2xl text-sm font-bold flex items-center shadow-sm cursor-pointer hover:bg-teal-100 transition-colors border border-teal-100"
                >
                  <Truck className="w-5 h-5 mr-2" /> 完修出庫: {dailyOutboundRmas.length}
                </div>
              </div>
          )}

          {scanMode === 'engineer_claim' && (
              <div className="flex justify-center space-x-4 mb-6">
                <div 
                  onClick={() => setDailyModal({ show: true, type: 'engineer_claim' })}
                  className="bg-orange-50 text-orange-700 px-5 py-3 rounded-2xl text-sm font-bold flex items-center shadow-sm cursor-pointer hover:bg-orange-100 transition-colors border border-orange-200"
                >
                  <Wrench className="w-5 h-5 mr-2" /> 今日移交紀錄: {dailyTransferredRmas.length}
                </div>
              </div>
          )}

          <Scan className={`mx-auto h-20 w-20 mb-4 ${scanMode === 'inbound' ? 'text-slate-300' : 'text-orange-200'}`} />
          <h2 className={`text-3xl font-black mb-2 tracking-tighter ${scanMode === 'inbound' ? 'text-slate-800' : 'text-orange-600'}`}>
              {scanMode === 'inbound' ? '雲端掃描中心' : '移交工程部作業'}
          </h2>
          <p className="text-slate-500 mb-8 text-sm">請將游標停在下方輸入框，並使用掃描槍刷讀{scanMode === 'inbound' ? '物流條碼' : 'RMA單號'}</p>
          
          <input 
            ref={inputRef}
            type="text" 
            placeholder="SCAN BARCODE..." 
            className={`w-full max-w-md border-4 p-5 text-center text-2xl font-mono rounded-2xl focus:outline-none transition-all shadow-lg uppercase ${scanMode === 'inbound' ? 'border-indigo-500 focus:ring-8 focus:ring-indigo-100' : 'border-orange-500 focus:ring-8 focus:ring-orange-100'}`}
            value={scanInput}
            onChange={(e) => setScanInput(e.target.value)}
            onKeyDown={handleScan}
          />

          {message && (
            <div className={`mt-8 p-4 rounded-2xl font-bold flex items-center justify-center animate-in zoom-in duration-200 ${message.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
              {message.type === 'success' ? <CheckCircle className="mr-2" size={20}/> : <AlertCircle className="mr-2" size={20}/>}
              {message.text}
            </div>
          )}
        </div>

        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200 flex flex-col h-full max-h-[800px]">
          <div className="flex justify-between items-center mb-6 pb-4 border-b border-slate-100 shrink-0">
            <h2 className="text-xl font-black flex items-center text-slate-800"><Package className="mr-2 text-indigo-500"/> 待出庫清單 <span className="ml-2 text-xs bg-slate-100 text-slate-500 px-2 py-1 rounded-lg">已完修</span></h2>
            <div className="flex space-x-2">
              <label className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-bold cursor-pointer hover:bg-emerald-700 flex items-center shadow-lg shadow-emerald-100 transition-colors">
                <Upload size={16} className="mr-2"/> 匯入單號 (Excel)
                <input type="file" accept=".xlsx, .xls" className="hidden" onChange={(e) => handleImportDailyExcel(e, (n, u) => setMessage({ type: 'success', text: `匯入完成！新增: ${n} 筆, 更新: ${u} 筆`}))} />
              </label>
              <button onClick={() => {
                const initialInputs = {};
                rmas.filter(r => r.status === 6 && !r.outboundTracking).forEach(r => {
                  initialInputs[r.id] = '';
                });
                setBatchInputs(initialInputs);
                setBatchModalOpen(true);
              }} className="bg-slate-100 text-slate-700 px-4 py-2 rounded-xl text-sm font-bold hover:bg-slate-200 flex items-center transition-colors">
                <Edit size={16} className="mr-2"/> 批次單號
              </button>
              <button onClick={handleOpenPrint} className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-indigo-700 flex items-center shadow-lg shadow-indigo-100 transition-all shadow-indigo-100 transition-colors">
                <Printer size={16} className="mr-2"/> 統一列印
              </button>
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto pr-2 space-y-4 pb-6">
            {rmas.filter(r => r.status === 6).map(rma => (
              <div key={rma.id} className="border border-slate-100 p-5 rounded-2xl flex justify-between items-center bg-slate-50 hover:border-indigo-200 transition-colors shadow-sm">
                <div className="flex-1 pr-4">
                  <div className="font-black text-lg text-slate-800 mb-1 flex items-center">
                    {rma.customerName}
                    {rma.isUrgent && <span className="bg-rose-500 text-white px-1.5 py-0.5 rounded text-[10px] font-black ml-2 animate-pulse uppercase tracking-widest">急件</span>}
                    <span className="text-xs text-slate-400 font-mono tracking-tighter ml-2">#{rma.id}</span>
                  </div>
                  <div className="text-sm text-slate-600 font-bold">{rma.productModel}</div>
                  <div className="text-xs text-slate-500 mt-2 flex items-center"><Phone size={12} className="mr-1"/> {rma.phone}</div>
                  {rma.email && <div className="text-xs text-slate-500 mt-1 flex items-center truncate"><Mail size={12} className="mr-1 shrink-0"/> {rma.email}</div>}
                  <div className="text-xs text-slate-500 mt-1 truncate" title={rma.address}><MapPin size={12} className="mr-1 inline-block -mt-0.5 shrink-0"/> {rma.address}</div>
                </div>
                {rma.outboundTracking ? (
                  <div className="text-right">
                      <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1">出庫物流單號</div>
                      <div className={`font-mono font-black text-lg px-3 py-1.5 rounded-xl shadow-inner flex items-center justify-end ${isTrackingDuplicate(rma.outboundTracking) ? 'text-rose-600 bg-rose-50 border-rose-200 border' : 'text-indigo-600 bg-indigo-50 border border-indigo-100'}`}>
                          {isTrackingDuplicate(rma.outboundTracking) && <AlertTriangle size={16} className="mr-1.5 text-rose-500" title="物流單號重複"/>}
                          {rma.outboundTracking}
                      </div>
                  </div>
                ) : (
                    <div className="flex flex-col space-y-2 w-56">
                        <button onClick={() => handleAutoShip(rma.id)} className="bg-teal-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-teal-700 shadow-md">
                          自動取號 (新竹物流)
                        </button>
                        <div className="flex space-x-2">
                          <input
                            type="text"
                            placeholder="手動輸入單號"
                            className="border-2 border-slate-200 p-2 text-xs rounded-xl w-full outline-none focus:border-indigo-500 transition-colors"
                            value={outboundManualInput[rma.id] || ''}
                            onChange={(e) => setOutboundManualInput({...outboundManualInput, [rma.id]: e.target.value})}
                          />
                          <button onClick={() => handleManualShip(rma.id)} className="bg-slate-700 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-slate-800">
                            綁定
                          </button>
                        </div>
                    </div>
                )}
              </div>
            ))}
            {rmas.filter(r => r.status === 6).length === 0 && <p className="text-slate-400 text-center py-10 font-bold italic">目前無待出庫項目</p>}
          </div>

          <div className="pt-6 border-t border-slate-100 shrink-0">
            <h3 className="text-lg font-black flex items-center mb-4 text-slate-700"><Wrench className="mr-2 text-orange-500"/> 等待領件清單 <span className="ml-2 text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded-lg">已入庫</span></h3>
            <div className="space-y-3 max-h-40 overflow-y-auto pr-2">
              {rmas.filter(r => r.status === 3).map(rma => (
                <div key={rma.id} className="border border-slate-100 p-3 rounded-xl flex justify-between bg-white items-center hover:shadow-md transition-shadow">
                  <div>
                    <div className="font-bold text-slate-800 text-sm">{rma.customerName} <span className="text-[10px] text-slate-400 font-mono">#{rma.id}</span></div>
                    <div className="text-xs text-slate-500 mt-1">{rma.productModel}</div>
                    <div className="text-[10px] text-indigo-600 font-mono font-bold mt-1.5 bg-indigo-50 px-2 py-0.5 rounded inline-flex items-center border border-indigo-100">
                      物流: {rma.inboundTracking || '無'}
                    </div>
                  </div>
                  <div className="text-right">
                      <div className="text-[9px] text-orange-500 font-black uppercase tracking-widest mb-1">入庫時間</div>
                      <div className="font-mono text-xs font-bold text-slate-600">{rma.receivedAt || '-'}</div>
                  </div>
                </div>
              ))}
              {rmas.filter(r => r.status === 3).length === 0 && <p className="text-slate-400 text-center py-4 text-sm font-bold italic">無待領件項目</p>}
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 shrink-0">
            <h3 className="text-lg font-black flex items-center mb-4 text-slate-700"><Truck className="mr-2 text-indigo-500"/> 等待入庫清單</h3>
            <div className="space-y-3 max-h-48 overflow-y-auto pr-2">
              {rmas.filter(r => [1,2].includes(r.status)).map(rma => (
                <div key={rma.id} className="border border-slate-100 p-3 rounded-xl flex justify-between bg-white items-center hover:shadow-md transition-shadow">
                  <div>
                    <div className="font-bold text-slate-800 text-sm">{rma.customerName} <span className="text-[10px] text-slate-400 font-mono">#{rma.id}</span></div>
                    <div className="text-xs text-slate-500 mt-1">{rma.productModel}</div>
                  </div>
                  <div className="text-right">
                      <div className="text-[9px] text-indigo-400 font-black uppercase tracking-widest mb-1">物流單號</div>
                      <div className={`font-mono px-2 py-1 rounded-lg text-xs font-bold border flex items-center ${isTrackingDuplicate(rma.inboundTracking) ? 'bg-rose-50 text-rose-600 border-rose-200' : 'bg-indigo-50 text-indigo-700 border-indigo-100'}`}>
                          {isTrackingDuplicate(rma.inboundTracking) && <AlertTriangle size={12} className="mr-1 text-rose-500" title="物流單號重複"/>}
                          {rma.inboundTracking || '尚未產生'}
                      </div>
                  </div>
                </div>
              ))}
              {rmas.filter(r => [1,2].includes(r.status)).length === 0 && <p className="text-slate-400 text-center py-4 text-sm font-bold italic">無待入庫項目</p>}
            </div>
          </div>
        </div>
      </div>

      {printData && (
        <div className="fixed inset-0 w-full min-h-screen bg-slate-200 z-[600] print:static print:inset-auto print:min-h-0 print:bg-white print:overflow-visible overflow-y-auto">
          <div className="print:hidden sticky top-0 z-50 bg-slate-900 text-white p-5 shadow-2xl flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-black flex items-center tracking-tight"><Printer className="mr-3 text-indigo-400" size={28}/> 物流標籤列印預覽</h2>
              <p className="text-sm text-slate-400 mt-1">目前共載入 <span className="text-white font-bold">{printData.length}</span> 張標籤，確認無誤後請點擊正式列印。</p>
            </div>
            <div className="flex space-x-4">
              <button onClick={executeWarehousePrint} className="bg-indigo-600 px-8 py-3 rounded-xl font-black text-lg hover:bg-indigo-700 shadow-lg shadow-indigo-900 transition-all active:scale-95">
                正式列印
              </button>
              <button onClick={() => setPrintData(null)} className="bg-slate-700 border border-slate-600 px-8 py-3 rounded-xl font-bold hover:bg-slate-600 transition-colors">
                取消返回
              </button>
            </div>
          </div>

          <div className="p-8 print:p-0 flex flex-wrap gap-8 justify-center print:block print:w-full">
            {printData.map(rma => (
              <div key={rma.id} className="bg-white border-2 border-slate-800 rounded-2xl p-6 w-[100mm] h-[150mm] shadow-xl flex flex-col print:shadow-none print:w-full print:h-auto print:border-none print:break-inside-avoid print:mb-8 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-2 bg-slate-800 print:hidden"></div>
                <div className="text-center border-b-4 border-slate-800 pb-3 mb-5 mt-2">
                  <h1 className="text-3xl font-black tracking-widest text-slate-900">新竹物流 HCT</h1>
                  <p className="text-sm font-bold text-slate-600 tracking-widest uppercase mt-1">一般宅配託運單</p>
                </div>
                <div className="text-center mb-5 bg-slate-50 py-3 rounded-xl border border-slate-100">
                  <div className="font-mono font-black text-xl mb-2 text-slate-800 tracking-widest">{rma.outboundTracking}</div>
                  <div className="flex justify-center scale-110 transform origin-top"><BarcodeSVG value={rma.outboundTracking} /></div>
                </div>
                <div className="border-4 border-slate-800 rounded-xl p-4 mb-4 flex-1 relative bg-white">
                  <div className="bg-slate-800 text-white inline-block px-3 py-1 text-xs font-black mb-3 rounded-br-lg rounded-tl-md absolute top-0 left-0 uppercase tracking-widest">收件人 TO</div>
                  <div className="mt-6 text-3xl font-black text-slate-900 mb-2 truncate">{rma.customerName} <span className="text-lg font-bold text-slate-500 ml-1">先生/小姐</span></div>
                  <div className="text-xl font-black text-slate-700 mb-3 tracking-widest flex items-center"><Phone size={18} className="mr-2 text-slate-400"/>{rma.phone}</div>
                  <div className="text-base font-bold text-slate-800 leading-snug flex items-start"><MapPin size={18} className="mr-2 mt-1 shrink-0 text-slate-400"/>{rma.address}</div>
                </div>
                <div className="border-2 border-slate-300 rounded-xl p-4 text-sm flex flex-col justify-between bg-slate-50">
                  <div>
                    <div className="text-slate-500 text-[10px] font-black mb-1 uppercase tracking-widest">寄件人 FROM</div>
                    <div className="font-black text-lg text-slate-800">原廠維修中心</div>
                    <div className="text-xs text-slate-600 font-medium mt-1">台北市內湖區科技路100號</div>
                    <div className="text-xs text-slate-600 font-mono mt-0.5">02-8888-9999</div>
                  </div>
                  <div className="mt-3 pt-3 border-t-2 border-dashed border-slate-300 flex justify-between items-end">
                    <div>
                       <div className="text-[10px] text-slate-500 font-black mb-0.5 uppercase tracking-widest">品名 / 備註</div>
                       <div className="font-bold text-slate-800 truncate max-w-[150px]">{rma.productModel}</div>
                    </div>
                    <div className="text-[10px] font-mono font-bold text-slate-500 bg-slate-200 px-2 py-1 rounded">
                      RMA: {rma.id}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {batchModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[150] p-4 print:hidden">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl flex flex-col max-h-[85vh] animate-in zoom-in duration-200">
            <div className="flex justify-between items-center p-6 border-b border-slate-100 shrink-0">
              <h3 className="text-xl font-black flex items-center text-slate-800 tracking-tight">
                <Edit className="mr-3 text-indigo-500" size={24}/> 批次綁定回程物流單號
              </h3>
              <button onClick={() => setBatchModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors p-1.5 rounded-full hover:bg-slate-100"><X size={20}/></button>
            </div>
            <div className="p-6 overflow-y-auto flex-1 bg-slate-50/50">
              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200">
                      <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest w-1/3">案件與客戶</th>
                      <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest w-1/3">產品機型</th>
                      <th className="p-4 text-[10px] font-black text-indigo-600 uppercase tracking-widest">回程單號輸入區</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y className-slate-100">
                    {rmas.filter(r => r.status === 6 && !r.outboundTracking).map((rma, index) => (
                      <tr key={rma.id} className="hover:bg-slate-50 transition-colors group">
                        <td className="p-4">
                          <div className="font-mono font-bold text-indigo-600 text-xs mb-1">{rma.id}</div>
                          <div className="text-sm font-black text-slate-800">{rma.customerName}</div>
                        </td>
                        <td className="p-4 text-sm font-bold text-slate-600">{rma.productModel}</td>
                        <td className="p-4">
                          <input
                            id={`batch-input-${index}`}
                            type="text"
                            placeholder="請刷讀條碼..."
                            className="border-2 border-slate-200 focus:border-indigo-500 p-3 w-full rounded-xl outline-none text-sm font-mono transition-colors focus:shadow-md"
                            value={batchInputs[rma.id] || ''}
                            onChange={(e) => setBatchInputs({...batchInputs, [rma.id]: e.target.value})}
                            onKeyDown={(e) => handleBatchInputKeyDown(e, index)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="p-5 border-t border-slate-100 flex justify-end space-x-3 bg-white shrink-0">
              <button onClick={() => setBatchModalOpen(false)} className="bg-white border-2 border-slate-200 text-slate-600 px-6 py-3 rounded-xl font-bold hover:bg-slate-50 transition-colors">
                取消返回
              </button>
              <button onClick={handleBatchSave} className="bg-indigo-600 text-white px-8 py-3 rounded-xl font-black hover:bg-indigo-700 shadow-lg shadow-indigo-100 transition-all active:scale-[0.98]">
                確認批次儲存
              </button>
            </div>
          </div>
        </div>
      )}

      {dailyModal.show && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[150] p-4 print:hidden">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl flex flex-col max-h-[85vh] animate-in zoom-in duration-200">
            <div className={`p-6 border-b shrink-0 flex justify-between items-center text-white rounded-t-3xl ${dailyModal.type === 'engineer_claim' ? 'bg-orange-600 border-orange-700' : (dailyModal.type === 'inbound' ? 'bg-indigo-700 border-indigo-800' : 'bg-teal-700 border-teal-800')}`}>
              <h3 className="text-xl font-black flex items-center tracking-tight">
                {dailyModal.type === 'engineer_claim' ? <Wrench className="mr-3 opacity-80" size={24}/> : (dailyModal.type === 'inbound' ? <Package className="mr-3 opacity-80" size={24}/> : <Truck className="mr-3 opacity-80" size={24}/>)}
                {dailyModal.type === 'engineer_claim' ? `單日移交工程部明細` : (dailyModal.type === 'inbound' ? '單日收件入庫明細' : '單日完修出庫明細')} 
                <span className="ml-3 px-3 py-1 bg-white/20 rounded-lg text-sm font-mono tracking-widest">{queryDate}</span>
              </h3>
              <button onClick={() => setDailyModal({ show: false, type: 'inbound' })} className="text-white/70 hover:text-white transition-colors p-1.5 rounded-full hover:bg-white/10"><X size={24}/></button>
            </div>
            <div className="p-6 overflow-y-auto flex-1 bg-slate-50/50">
              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200">
                      <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">案件編號</th>
                      <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">客戶資訊</th>
                      <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">產品機型</th>
                      {dailyModal.type === 'engineer_claim' ? (
                        <>
                          <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">故障描述</th>
                          <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest text-right">移交時間</th>
                        </>
                      ) : (
                        <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest text-right">綁定物流單號</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(dailyModal.type === 'engineer_claim' ? dailyTransferredRmas : (dailyModal.type === 'inbound' ? dailyInboundRmas : dailyOutboundRmas)).map(rma => {
                      if (dailyModal.type === 'engineer_claim') {
                        return (
                          <tr key={rma.id} className="hover:bg-slate-50 transition-colors">
                            <td className="p-4 font-mono font-bold text-orange-600 text-sm">{rma.id}</td>
                            <td className="p-4">
                              <div className="font-black text-slate-800 text-sm mb-1">{rma.customerName}</div>
                              <div className="text-xs text-slate-500 font-mono">{rma.phone}</div>
                            </td>
                            <td className="p-4 text-sm font-bold text-slate-700">{rma.productModel}</td>
                            <td className="p-4">
                              <div className="text-xs text-rose-500 font-bold mb-1">{rma.issueType}</div>
                              <div className="text-[10px] text-slate-500 truncate max-w-[150px]" title={rma.issue}>{rma.issue || '無說明'}</div>
                            </td>
                            <td className="p-4 text-right font-mono text-xs text-slate-500">{rma.transferDate}</td>
                          </tr>
                        );
                      } else {
                        const trackingStr = dailyModal.type === 'inbound' ? rma.inboundTracking : rma.outboundTracking;
                        return (
                          <tr key={rma.id} className="hover:bg-slate-50 transition-colors">
                            <td className="p-4 font-mono font-bold text-indigo-600 text-sm">{rma.id}</td>
                            <td className="p-4">
                              <div className="font-black text-slate-800 text-sm mb-1">{rma.customerName}</div>
                              <div className="text-xs text-slate-500 font-mono">{rma.phone}</div>
                            </td>
                            <td className="p-4 text-sm font-bold text-slate-700">{rma.productModel}</td>
                            <td className="p-4 text-right flex justify-end">
                               <span className={`font-mono text-sm font-black px-3 py-1.5 rounded-lg border flex items-center w-max ${isTrackingDuplicate(trackingStr) ? 'bg-rose-50 text-rose-600 border-rose-200' : 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                                 {isTrackingDuplicate(trackingStr) && <AlertTriangle size={14} className="mr-1.5 text-rose-500" title="物流單號重複"/>}
                                 {trackingStr}
                               </span>
                            </td>
                          </tr>
                        );
                      }
                    })}
                    {(dailyModal.type === 'engineer_claim' ? dailyTransferredRmas : (dailyModal.type === 'inbound' ? dailyInboundRmas : dailyOutboundRmas)).length === 0 && (
                      <tr><td colSpan={dailyModal.type === 'engineer_claim' ? "5" : "4"} className="p-16 text-center text-slate-400 font-bold italic text-lg">今日尚無相關作業紀錄</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="p-5 border-t border-slate-100 flex justify-between items-center bg-white rounded-b-3xl shrink-0">
              <div className="text-xs text-slate-400 font-bold hidden md:block">
                提示：可匯出 Excel 批次{dailyModal.type === 'engineer_claim' ? '移交' : '填寫物流單號'}，完成後再匯入更新
              </div>
              <div className="flex space-x-3">
                <label className="bg-indigo-50 text-indigo-700 border border-indigo-200 px-6 py-3 rounded-xl font-bold hover:bg-indigo-100 transition-colors shadow-sm flex items-center cursor-pointer active:scale-[0.98]">
                  <Upload size={18} className="mr-2"/> 匯入{dailyModal.type === 'engineer_claim' ? '批次移交' : '更新單號'}
                  <input type="file" accept=".xlsx, .xls" className="hidden" onChange={handleImportDailyExcel} />
                </label>
                <button onClick={handleExportDailyExcel} className="bg-emerald-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-100 flex items-center active:scale-[0.98]">
                  <Download size={18} className="mr-2"/> 匯出 Excel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

// --- 工程師端功能 ---
const EngineerView = ({ ctx }) => {
  const { rmas, saveRma, showMessage, engineers, activeEngineer, setActiveEngineer, handleExportExcel, handleImportExcel, appearanceOptions, accessoryOptions } = ctx;
  const myTasks = rmas.filter(r => r.assignedEngineer === activeEngineer && activeEngineer !== '' && [4, 5].includes(r.status));
  const unassignedTasks = rmas.filter(r => r.status === 8); // 全域待分配池
  const inProgressTasks = myTasks.filter(r => r.status === 4 || r.status === 5);
  
  const [activeRepair, setActiveRepair] = useState(null);
  const [repairDraft, setRepairDraft] = useState({ notes: '', parts: [], appearance: [], accessories: [], cost: 0 });
  const [customPartInput, setCustomPartInput] = useState('');

  // 新增：每日領件查詢相關 State
  const [queryDate, setQueryDate] = useState(new Date().toISOString().split('T')[0]);
  const [showDailyModal, setShowDailyModal] = useState(false);
  
  // 新增：掃碼領件相關 State
  const [scanInput, setScanInput] = useState('');
  const inputRef = useRef(null);

  const formattedQueryDate = new Date(queryDate).toLocaleDateString();
  const dailyClaimedRmas = rmas.filter(r => r.assignedEngineer === activeEngineer && r.claimDate && r.claimDate.includes(formattedQueryDate));

  const handleScan = async (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!activeEngineer) {
        showMessage('請先在上方選擇您的工程師席位！', 'error');
        setScanInput('');
        return;
      }
      const code = scanInput.trim().toUpperCase();
      if (!code) return;

      const rma = rmas.find(r => r.inboundTracking?.toUpperCase() === code || r.id.toUpperCase() === code);

      if (!rma) {
        showMessage('找不到對應的單號！', 'error');
      } else if (rma.status !== 8) {
        showMessage(`此單號目前狀態為「${STATUS_MAP[rma.status]?.text}」，無法指派/認領！`, 'error');
      } else {
        await saveRma({
          ...rma,
          status: 5,
          assignedEngineer: activeEngineer,
          claimDate: new Date().toLocaleString(),
          assignedAt: new Date().toLocaleString(),
          assignedTimestamp: Date.now()
        });
        showMessage(`掃碼成功！已認領單號：${rma.id}`);
      }
      setScanInput('');
    }
  };

  const assignTask = async (id, engName) => {
    const r = rmas.find(x => x.id === id);
    if (r && engName) {
      await saveRma({ 
          ...r, 
          status: 5, 
          assignedEngineer: engName, 
          claimDate: new Date().toLocaleString(), 
          assignedAt: new Date().toLocaleString(), 
          assignedTimestamp: Date.now() 
      });
      showMessage(`已成功指派給 ${engName}`);
    }
  };

  const openRepairForm = (rma) => {
      setActiveRepair(rma);
      const initialParts = rma.partsUsed ? rma.partsUsed.split(',').map(p => p.trim()).filter(Boolean) : [];
      const initialAppearance = rma.appearance ? rma.appearance.split(', ').filter(Boolean) : [];
      const initialAccessories = rma.accessories ? rma.accessories.split(', ').filter(Boolean) : [];
      setRepairDraft({ notes: rma.repairNotes || '', parts: initialParts, appearance: initialAppearance, accessories: initialAccessories, cost: rma.repairCost || 0 });
      setCustomPartInput('');
  };

  const handleComplete = async (id, draft) => {
    const r = rmas.find(x => x.id === id);
    if (r) {
      await saveRma({ 
          ...r, 
          status: 6, 
          repairNotes: draft.notes, 
          partsUsed: draft.parts.join(', '), 
          appearance: draft.appearance.join(', '),
          accessories: draft.accessories.join(', '),
          repairCost: draft.cost,
          completedAt: new Date().toLocaleString(), 
          completedTimestamp: Date.now() 
      });
      showMessage('維修資料已同步上傳至雲端！');
    }
  };

  const saveDraft = async (id, draft) => {
    const r = rmas.find(x => x.id === id);
    if (r) {
      await saveRma({ ...r, repairNotes: draft.notes, partsUsed: draft.parts.join(', '), appearance: draft.appearance.join(', '), accessories: draft.accessories.join(', '), repairCost: draft.cost });
      showMessage('維修進度已暫存！');
    }
  };

  const claimTask = async (id) => {
    const r = rmas.find(x => x.id === id);
    if (r) {
      await saveRma({ 
          ...r, 
          status: 5, 
          assignedEngineer: activeEngineer, 
          claimDate: new Date().toLocaleString(), 
          assignedAt: new Date().toLocaleString(), 
          assignedTimestamp: Date.now() 
      });
      showMessage('已認領成功 (工程師已取件)');
    }
  };

  const startRepair = async (id) => {
    const r = rmas.find(x => x.id === id);
    if (r) {
      await saveRma({ ...r, status: 4 });
      showMessage('已開始檢修，狀態變更為「維修中」');
    }
  };

  // 新增：匯出工程師每日領件明細
  const handleExportDailyExcel = async () => {
    try {
      const XLSX = await import('https://cdn.sheetjs.com/xlsx-0.20.0/package/xlsx.mjs');
      const headers = ['RMA單號', '領件時間', '客戶姓名', '產品型號', '故障類別', '故障描述', '檢修處置紀錄', '耗用料件', '維修報價'];
      const rows = dailyClaimedRmas.map(r => [
        r.id, r.claimDate, r.customerName, r.productModel, r.issueType, r.issue || '', r.repairNotes || '', r.partsUsed || '', r.repairCost || 0
      ]);
      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Daily_Claims");
      XLSX.writeFile(wb, `工程師領件明細_${activeEngineer}_${queryDate.replace(/-/g, '')}.xlsx`);
      showMessage('領件明細 Excel 匯出成功！');
    } catch(err) {
      showMessage('Excel 匯出失敗', 'error');
    }
  };

  // 新增：匯入工程師每日領件明細以更新維修紀錄
  const handleImportDailyExcel = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const XLSX = await import('https://cdn.sheetjs.com/xlsx-0.20.0/package/xlsx.mjs');
      const reader = new FileReader();
      reader.onload = async (event) => {
        const data = new Uint8Array(event.target.result);
        const workbook = XLSX.read(data, {type: 'array'});
        const ws = workbook.Sheets[workbook.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json(ws, {header: 1});
        
        if (json.length < 2) {
          showMessage("匯入失敗：檔案格式不正確或無資料", "error");
          return;
        }
        
        let updateCount = 0;
        const promises = json.slice(1).map(row => {
          const id = row[0]?.toString().trim();
          const repairNotes = row[6]?.toString().trim() || '';
          const partsUsed = row[7]?.toString().trim() || '';
          const repairCost = Number(row[8]) || 0;
          
          if (!id) return Promise.resolve();
          
          const existing = rmas.find(r => r.id === id && r.assignedEngineer === activeEngineer);
          if (existing) {
            updateCount++;
            return saveRma({ ...existing, repairNotes, partsUsed, repairCost });
          }
          return Promise.resolve();
        });
        
        await Promise.all(promises);
        setShowDailyModal(false);
        showMessage(`成功匯入並更新 ${updateCount} 筆檢修紀錄！`);
      };
      reader.readAsArrayBuffer(file);
    } catch(err) {
      showMessage('Excel 匯入失敗', 'error');
    }
    e.target.value = null;
  };

  return (
    <div className="space-y-6">
      <div className="bg-slate-900 text-white p-6 rounded-3xl flex flex-col sm:flex-row justify-between items-center shadow-2xl gap-4">
          <div className="flex items-center space-x-6 w-full sm:w-auto">
              <div className="bg-indigo-600 p-4 rounded-2xl shadow-inner"><User size={28}/></div>
              <div className="flex-1">
                  <div className="text-[10px] text-indigo-400 font-black uppercase tracking-widest mb-1">登入雲端維修席位</div>
                  <select className="bg-transparent text-2xl font-black outline-none border-b-2 border-indigo-500 cursor-pointer w-full" value={activeEngineer} onChange={e=>setActiveEngineer(e.target.value)}>
                      <option value="" disabled>-- 請選擇工程師 --</option>
                      {Array.isArray(engineers) && engineers.map(e => <option key={e} value={e} className="text-black">{e}</option>)}
                  </select>
              </div>
          </div>
          <div className="flex space-x-2 w-full sm:w-auto justify-end">
              <label className="bg-slate-800 text-indigo-300 px-4 py-2 rounded-xl text-xs font-bold border border-slate-700 cursor-pointer hover:bg-slate-700">
                <Upload size={14} className="mr-2 inline"/> 批次同步
                <input type="file" accept=".xlsx, .xls" className="hidden" onChange={(e) => handleImportExcel(e, () => showMessage('雲端紀錄同步完畢'))} />
              </label>
              <button onClick={() => {
                  if (!activeEngineer) return showMessage('請先在上方選擇您的工程師席位！', 'error');
                  handleExportExcel(myTasks, `My_Tasks_${activeEngineer}`);
              }} className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-lg hover:bg-indigo-700 transition-all active:scale-[0.98] flex items-center">
                <Download size={14} className="mr-2 inline"/> 匯出工作表
              </button>
          </div>
      </div>

      {/* 新增：每日領件查詢控制列 */}
      <div className="flex flex-wrap items-center gap-4 bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
         <div className="flex items-center space-x-3">
            <span className="font-bold text-slate-600 text-sm">查詢領件日期：</span>
            <input 
               type="date" 
               className="border-2 border-slate-200 p-2 rounded-xl text-sm outline-none focus:border-indigo-500 cursor-pointer bg-slate-50 hover:bg-white transition-colors"
               value={queryDate}
               onChange={(e) => setQueryDate(e.target.value)}
            />
         </div>
         <button 
            onClick={() => setShowDailyModal(true)}
            className="bg-orange-50 text-orange-700 px-5 py-2.5 rounded-xl text-sm font-bold flex items-center hover:bg-orange-100 transition-colors border border-orange-200 shadow-sm"
         >
            <Search className="w-4 h-4 mr-2" /> 每日領件紀錄 ({dailyClaimedRmas.length})
         </button>
      </div>

      {/* 新增：快速掃碼領件區塊 */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-col items-center justify-center">
          <Scan className="text-indigo-400 w-10 h-10 mb-2" />
          <h3 className="text-lg font-black text-slate-700 mb-1">快速掃碼領件/指派</h3>
          <p className="text-xs text-slate-500 mb-4">請刷讀從倉管移交的包裹物流單號或 RMA 單號，將自動認領給您</p>
          <input 
            ref={inputRef}
            type="text" 
            placeholder="SCAN BARCODE..." 
            className="w-full max-w-md border-4 border-indigo-100 focus:border-indigo-500 p-4 text-center text-xl font-mono rounded-2xl focus:outline-none transition-all uppercase focus:ring-4 focus:ring-indigo-50"
            value={scanInput}
            onChange={(e) => setScanInput(e.target.value)}
            onKeyDown={handleScan}
          />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 w-full">
          {/* 左側：個人待修隊列 */}
          <div className="space-y-4 w-full">
              <h2 className="text-lg font-black text-slate-800 px-2 flex items-center"><Play size={18} className="mr-2 text-indigo-500"/> 個人待修隊列 ({myTasks.length})</h2>
              <div className="grid grid-cols-1 gap-6">
                {myTasks.map(r => (
                    <div key={r.id} className="bg-white border-2 border-indigo-50 rounded-3xl p-6 shadow-sm hover:shadow-md transition-all group flex flex-col">
                        <div className="flex justify-between items-start mb-4">
                            <div>
                               <div className="text-[10px] text-indigo-400 font-mono font-bold mb-1 flex items-center">
                                 #{r.id}
                                 {r.isUrgent && <span className="bg-rose-500 text-white px-1.5 py-0.5 rounded text-[10px] font-black ml-2 animate-pulse uppercase tracking-widest">急件</span>}
                               </div>
                               <h3 className="text-2xl font-black text-slate-800">{r.customerName}</h3>
                               <div className="flex items-center text-[10px] text-slate-400 font-bold mt-1"><Phone size={10} className="mr-1 shrink-0"/> {r.phone}</div>
                               {r.email && <div className="flex items-center text-[10px] text-slate-400 font-bold mt-0.5"><Mail size={10} className="mr-1 shrink-0"/> {r.email}</div>}
                            </div>
                            <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${STATUS_MAP[r.status].color}`}>{STATUS_MAP[r.status].text}</span>
                        </div>
                        <div className="bg-slate-50 p-4 rounded-2xl grid grid-cols-2 gap-4 mb-5 border border-slate-100 flex-1">
                           <div><div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">機型 / SN</div><div className="text-sm font-black text-slate-700">{r.productModel}</div><div className="text-[10px] font-mono text-indigo-600">{r.sn}</div></div>
                           <div><div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">故障類別</div><div className="text-sm font-black text-rose-500">{r.issueType}</div></div>
                        </div>
                        <div className="mb-4">
                           <div className="text-[10px] text-slate-400 font-bold uppercase mb-1 text-[10px]">詳細狀況</div>
                           <div className="text-xs text-slate-600 bg-white border border-slate-100 p-3 rounded-xl italic leading-relaxed">"{r.issue || '無詳細說明'}"</div>
                        </div>
                        {r.status === 5 ? (
                          <button onClick={() => startRepair(r.id)} className="w-full bg-orange-500 text-white py-3.5 rounded-2xl font-bold shadow-lg shadow-orange-100 hover:bg-orange-600 active:scale-[0.98] transition-all text-sm flex items-center justify-center">
                            <Play size={16} className="mr-2"/> 開始進行維修
                          </button>
                        ) : (
                          <button onClick={() => openRepairForm(r)} className="w-full bg-indigo-50 text-indigo-700 border-2 border-indigo-200 py-3.5 rounded-2xl font-bold hover:bg-indigo-100 active:scale-[0.98] transition-all text-sm flex items-center justify-center">
                            <Wrench size={16} className="mr-2"/> 進入維修表單
                          </button>
                        )}
                    </div>
                ))}
              </div>
              {myTasks.length === 0 && <div className="text-center py-24 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200 text-slate-400 italic font-medium">目前的維修席位沒有進行中的案件</div>}
          </div>

          {/* 右側：全域待分配案件池 */}
          <div className="space-y-4 w-full">
              <h2 className="text-lg font-black text-slate-500 px-2 flex items-center"><Package size={18} className="mr-2"/> 全域待分配案件池 ({unassignedTasks.length})</h2>
              <div className="grid grid-cols-1 gap-6">
                {unassignedTasks.map(r => (
                    <div key={r.id} className="bg-white border border-slate-200 rounded-3xl p-6 hover:border-pink-400 transition-all group shadow-sm flex flex-col">
                        <div className="flex justify-between items-center mb-3">
                           <div className="font-black text-slate-700 text-lg leading-none flex items-center">
                             {r.customerName}
                             {r.isUrgent && <span className="bg-rose-500 text-white px-1.5 py-0.5 rounded text-[10px] font-black ml-2 animate-pulse uppercase tracking-widest">急件</span>}
                             <span className="text-[10px] text-slate-300 ml-2 font-mono tracking-tighter">#{r.id}</span>
                           </div>
                           <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${STATUS_MAP[r.status].color}`}>{STATUS_MAP[r.status].text}</span>
                        </div>
                        <div className="text-xs text-slate-500 mb-6 bg-slate-50 p-4 rounded-xl border border-slate-100">
                           <div className="flex justify-between"><span>機型：{r.productModel}</span> <span className="font-mono text-indigo-400">SN: {r.sn}</span></div>
                           <div className="mt-2 text-rose-500 font-bold">故障：{r.issueType}</div>
                           {r.transferDate && <div className="mt-2 pt-2 border-t border-slate-200 text-[10px] text-slate-400 font-mono">移交時間: {r.transferDate}</div>}
                           {r.inboundTracking && <div className="mt-1 text-[10px] text-indigo-400 font-mono">物流: {r.inboundTracking}</div>}
                        </div>
                        <div className="mt-auto flex flex-col gap-2">
                           <div className="flex gap-2">
                              <select 
                                  className="flex-1 border-2 border-slate-200 p-2.5 rounded-xl text-xs font-bold outline-none focus:border-indigo-500 text-slate-600 bg-white cursor-pointer"
                                  onChange={(e) => {
                                      if (e.target.value) {
                                          assignTask(r.id, e.target.value);
                                          e.target.value = "";
                                      }
                                  }}
                                  defaultValue=""
                              >
                                  <option value="" disabled>指派給其他工程師...</option>
                                  {Array.isArray(engineers) && engineers.map(eng => <option key={eng} value={eng}>{eng}</option>)}
                              </select>
                              <button onClick={() => {
                                  if (!activeEngineer) return showMessage('請先在上方選擇您的工程師席位！', 'error');
                                  assignTask(r.id, activeEngineer);
                              }} className="bg-slate-800 text-white px-4 rounded-xl text-xs font-bold hover:bg-slate-700 transition-colors whitespace-nowrap shadow-sm">
                                自己認領
                              </button>
                           </div>
                        </div>
                    </div>
                ))}
              </div>
              {unassignedTasks.length === 0 && <div className="text-center py-10 text-slate-300 text-sm font-bold">案件池目前已清空</div>}
          </div>
      </div>

      {activeRepair && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center z-[200] p-4">
           <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl overflow-hidden animate-in zoom-in duration-200 flex flex-col max-h-[95vh]">
              <div className="bg-indigo-700 p-5 text-white flex justify-between items-center shrink-0">
                  <h3 className="font-bold flex items-center text-lg tracking-wider"><Wrench className="mr-3 text-indigo-300" size={24}/> 維修作業表單 <span className="ml-3 px-2 py-0.5 bg-indigo-900 rounded-md text-xs font-mono">{activeRepair.id}</span></h3>
                  <button onClick={() => setActiveRepair(null)} className="hover:bg-indigo-600 p-1.5 rounded-full transition-colors"><X size={20}/></button>
              </div>
              <div className="p-6 overflow-y-auto flex-1 grid grid-cols-1 md:grid-cols-2 gap-8 bg-slate-50/50">
                  <div className="space-y-6">
                      <div>
                          <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-3 border-b border-slate-200 pb-2 flex items-center"><User size={14} className="mr-1"/> 客戶完整資訊</h4>
                          <div className="bg-white p-5 rounded-2xl space-y-4 border border-slate-200 shadow-sm">
                              <div className="flex items-center"><span className="w-16 text-xs text-slate-400 font-bold">姓名</span> <span className="font-black text-slate-800 text-base">{activeRepair.customerName}</span></div>
                              <div className="flex items-center"><span className="w-16 text-xs text-slate-400 font-bold">電話</span> <span className="text-slate-700 font-mono font-medium flex items-center"><Phone size={12} className="mr-1 text-indigo-400"/>{activeRepair.phone}</span></div>
                              <div className="flex items-center"><span className="w-16 text-xs text-slate-400 font-bold">E-Mail</span> <span className="text-slate-700 font-medium flex items-center"><Mail size={12} className="mr-1 text-indigo-400"/>{activeRepair.email || '無紀錄'}</span></div>
                              <div className="flex items-center"><span className="w-16 text-xs text-slate-400 font-bold">LINE ID</span> <span className="text-emerald-700 font-medium flex items-center"><MessageSquare size={12} className="mr-1 text-emerald-400"/>{activeRepair.lineId || '無紀錄'}</span></div>
                              <div className="flex items-start"><span className="w-16 text-xs text-slate-400 font-bold mt-0.5">地址</span> <span className="text-slate-600 flex-1 leading-relaxed text-sm flex items-start"><MapPin size={14} className="mr-1 mt-0.5 text-indigo-400 shrink-0"/>{activeRepair.address}</span></div>
                          </div>
                      </div>
                      <div>
                          <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-3 border-b border-slate-200 pb-2 flex items-center"><Package size={14} className="mr-1"/> 產品與故障資訊</h4>
                          <div className="bg-white p-5 rounded-2xl space-y-4 border border-slate-200 shadow-sm">
                              <div className="flex justify-between items-center border-b border-slate-50 pb-3">
                                  <span className="text-xs text-slate-400 font-bold">產品機型</span>
                                  <span className="font-black text-slate-800">{activeRepair.productModel}</span>
                              </div>
                              <div className="flex justify-between items-center border-b border-slate-50 pb-3">
                                  <span className="text-xs text-slate-400 font-bold">機器序號 (SN)</span>
                                  <span className="font-mono text-indigo-600 font-bold bg-indigo-50 px-2 py-0.5 rounded">{activeRepair.sn}</span>
                              </div>
                              <div className="flex justify-between items-center border-b border-slate-50 pb-3">
                                  <span className="text-xs text-slate-400 font-bold">購買日期</span>
                                  <span className="font-bold text-slate-800">{activeRepair.purchaseDate || '未提供'}</span>
                              </div>
                              <div className="flex justify-between items-center border-b border-slate-50 pb-3">
                                  <span className="text-xs text-slate-400 font-bold">故障類別</span>
                                  <span className="font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded">{activeRepair.issueType}</span>
                              </div>
                              <div>
                                  <span className="text-xs text-slate-400 font-bold block mb-2">客述詳細狀況</span>
                                  <p className="text-sm text-slate-700 bg-slate-50 p-4 rounded-xl border border-slate-100 italic leading-relaxed whitespace-pre-wrap">
                                    {activeRepair.issue || '客戶未提供詳細說明'}
                                  </p>
                              </div>
                          </div>
                      </div>
                  </div>
                  <div className="space-y-6 flex flex-col h-full">
                      <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-3 border-b border-slate-200 pb-2 flex items-center"><Wrench size={14} className="mr-1"/> 檢修與處置作業</h4>
                      <div className="flex-1 flex flex-col space-y-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
                              <div>
                                  <label className="block text-xs font-bold text-slate-500 mb-2">設備外觀確認</label>
                                  <div className="flex flex-wrap gap-2">
                                      {(appearanceOptions || []).map(opt => (
                                          <label key={opt} className="flex items-center space-x-1 cursor-pointer">
                                              <input type="checkbox" className="accent-indigo-600 w-3.5 h-3.5" checked={repairDraft.appearance.includes(opt)} onChange={() => setRepairDraft({...repairDraft, appearance: toggleArrayItem(repairDraft.appearance, opt)})} />
                                              <span className="text-xs text-slate-700">{opt}</span>
                                          </label>
                                      ))}
                                  </div>
                              </div>
                              <div>
                                  <label className="block text-xs font-bold text-slate-500 mb-2">隨附配件確認</label>
                                  <div className="flex flex-wrap gap-2">
                                      {(accessoryOptions || []).map(opt => (
                                          <label key={opt} className="flex items-center space-x-1 cursor-pointer">
                                              <input type="checkbox" className="accent-indigo-600 w-3.5 h-3.5" checked={repairDraft.accessories.includes(opt)} onChange={() => setRepairDraft({...repairDraft, accessories: toggleArrayItem(repairDraft.accessories, opt)})} />
                                              <span className="text-xs text-slate-700">{opt}</span>
                                          </label>
                                      ))}
                                  </div>
                              </div>
                          </div>
                          <div>
                              <label className="block text-sm font-black text-slate-700 mb-2">耗用料件清單</label>
                              <div className="flex flex-wrap gap-2 mb-3">
                                {repairDraft.parts.map((p, idx) => (
                                  <span key={idx} className="bg-indigo-50 border border-indigo-100 text-indigo-700 px-3 py-1 rounded-lg flex items-center text-sm font-bold shadow-sm">
                                    {p}
                                    <button type="button" onClick={() => setRepairDraft({...repairDraft, parts: repairDraft.parts.filter((_, i) => i !== idx)})} className="ml-2 text-indigo-400 hover:text-rose-500 transition-colors"><X size={14}/></button>
                                  </span>
                                ))}
                                {repairDraft.parts.length === 0 && <span className="text-xs text-slate-400 font-medium py-1">尚未加入任何料件...</span>}
                              </div>
                              <div className="flex flex-col sm:flex-row gap-2">
                                <select 
                                    className="flex-1 border-2 border-slate-200 p-3 rounded-xl focus:border-indigo-500 outline-none text-slate-700 transition-colors font-medium text-sm cursor-pointer"
                                    onChange={(e) => {
                                      if (e.target.value && !repairDraft.parts.includes(e.target.value)) {
                                        setRepairDraft({...repairDraft, parts: [...repairDraft.parts, e.target.value]});
                                      }
                                      e.target.value = ""; 
                                    }}
                                    defaultValue=""
                                >
                                    <option value="" disabled>-- 從常用清單快速加入 --</option>
                                    {SPARE_PARTS.map(p => (
                                        <option key={p} value={p} disabled={repairDraft.parts.includes(p)}>{p}</option>
                                    ))}
                                </select>
                                <div className="flex flex-1 gap-2">
                                  <input 
                                      type="text"
                                      className="flex-1 border-2 border-slate-200 p-3 rounded-xl focus:border-indigo-500 outline-none text-slate-700 transition-colors font-medium text-sm"
                                      placeholder="或輸入自訂料件..."
                                      value={customPartInput}
                                      onChange={(e) => setCustomPartInput(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          e.preventDefault();
                                          if (customPartInput.trim() && !repairDraft.parts.includes(customPartInput.trim())) {
                                            setRepairDraft({...repairDraft, parts: [...repairDraft.parts, customPartInput.trim()]});
                                            setCustomPartInput('');
                                          }
                                        }
                                      }}
                                  />
                                  <button 
                                    type="button" 
                                    onClick={() => {
                                      if (customPartInput.trim() && !repairDraft.parts.includes(customPartInput.trim())) {
                                        setRepairDraft({...repairDraft, parts: [...repairDraft.parts, customPartInput.trim()]});
                                        setCustomPartInput('');
                                      }
                                    }}
                                    className="bg-slate-800 text-white px-4 rounded-xl font-bold hover:bg-slate-700 transition-colors shadow-sm whitespace-nowrap text-sm"
                                  >
                                    加入
                                  </button>
                                </div>
                              </div>
                          </div>

                          <div className="bg-indigo-50 p-4 rounded-xl border border-indigo-100">
                              <label className="block text-sm font-black text-indigo-800 mb-2">維修報價 (NT$)</label>
                              <input 
                                  type="number" 
                                  className="w-full border-2 border-indigo-200 p-3 rounded-xl focus:border-indigo-500 outline-none text-indigo-900 transition-colors font-black text-lg"
                                  placeholder="請輸入報價金額，無收費請填寫 0"
                                  value={repairDraft.cost || ''}
                                  onChange={e => setRepairDraft({...repairDraft, cost: Number(e.target.value)})}
                              />
                          </div>

                          <div className="flex-1 flex flex-col">
                              <label className="block text-sm font-black text-slate-700 mb-2">檢修紀錄與處置說明</label>
                              <textarea 
                                  className="w-full flex-1 border-2 border-slate-200 p-4 rounded-xl focus:border-indigo-500 outline-none text-sm text-slate-700 transition-colors resize-none placeholder:text-slate-300 leading-relaxed min-h-[150px]"
                                  placeholder="請詳細記錄：&#10;1. 檢測出的實際問題&#10;2. 更換了哪些具體元件 (若有)&#10;3. 最終的開機/燒機測試狀況..."
                                  value={repairDraft.notes}
                                  onChange={e => setRepairDraft({...repairDraft, notes: e.target.value})}
                              />
                          </div>
                      </div>
                  </div>
              </div>
              <div className="bg-white p-5 flex justify-end space-x-3 border-t border-slate-200 shrink-0">
                  <button onClick={() => setActiveRepair(null)} className="px-6 py-3 rounded-xl font-bold text-slate-600 bg-white border-2 border-slate-200 hover:bg-slate-50 transition-colors">
                    取消返回
                  </button>
                  <button 
                    onClick={() => {
                      saveDraft(activeRepair.id, repairDraft);
                      setActiveRepair(null);
                    }} 
                    className="px-6 py-3 rounded-xl font-bold text-indigo-700 bg-indigo-50 border-2 border-indigo-100 hover:bg-indigo-100 hover:border-indigo-200 transition-colors flex items-center"
                  >
                    <Save className="mr-2" size={16}/> 暫存草稿
                  </button>
                  <button 
                    onClick={() => {
                      if (repairDraft.parts.length === 0) {
                        showMessage("請加入「耗用料件」！若無更換零件，請加入「無更換零件」。", "error");
                        return;
                      }
                      handleComplete(activeRepair.id, repairDraft);
                      setActiveRepair(null);
                    }} 
                    className="px-8 py-3 rounded-xl font-black text-white bg-teal-600 hover:bg-teal-700 shadow-lg shadow-teal-200 transition-all active:scale-[0.98] flex items-center"
                  >
                    <CheckCircle className="mr-2" size={18}/> 確認完修 (移轉出庫)
                  </button>
              </div>
           </div>
        </div>
      )}

      {/* 新增：每日領件紀錄與匯入/匯出 Modal */}
      {showDailyModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[150] p-4 print:hidden">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl flex flex-col max-h-[85vh] animate-in zoom-in duration-200">
            <div className="p-6 border-b shrink-0 flex justify-between items-center text-white rounded-t-3xl bg-orange-600 border-orange-700">
              <h3 className="text-xl font-black flex items-center tracking-tight">
                <Wrench className="mr-3 opacity-80" size={24}/>
                {activeEngineer || '未選擇工程師'} 每日領件紀錄與維修維護
                <span className="ml-3 px-3 py-1 bg-white/20 rounded-lg text-sm font-mono tracking-widest">{queryDate}</span>
              </h3>
              <button onClick={() => setShowDailyModal(false)} className="text-white/70 hover:text-white transition-colors p-1.5 rounded-full hover:bg-white/10"><X size={24}/></button>
            </div>
            <div className="p-6 overflow-y-auto flex-1 bg-slate-50/50">
              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200">
                      <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">案件編號</th>
                      <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">客戶與產品</th>
                      <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">故障資訊</th>
                      <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">目前紀錄與耗用料件</th>
                      <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest text-right">領件時間</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dailyClaimedRmas.map(rma => (
                      <tr key={rma.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-4 font-mono font-bold text-orange-600 text-sm">{rma.id}</td>
                        <td className="p-4">
                          <div className="font-black text-slate-800 text-sm mb-1">{rma.customerName}</div>
                          <div className="text-xs text-slate-500 font-bold">{rma.productModel}</div>
                        </td>
                        <td className="p-4">
                          <div className="text-xs text-rose-500 font-bold mb-1">{rma.issueType}</div>
                          <div className="text-[10px] text-slate-500 truncate max-w-[150px]" title={rma.issue}>{rma.issue || '無說明'}</div>
                        </td>
                        <td className="p-4">
                          <div className="text-xs text-slate-600 truncate max-w-[200px] mb-1" title={rma.repairNotes}>
                             <span className="font-bold text-slate-400">紀錄:</span> {rma.repairNotes || '-'}
                          </div>
                          <div className="text-xs text-indigo-500 truncate max-w-[200px]" title={rma.partsUsed}>
                             <span className="font-bold text-slate-400">料件:</span> {rma.partsUsed || '-'}
                          </div>
                        </td>
                        <td className="p-4 text-right font-mono text-xs text-slate-500">{rma.claimDate}</td>
                      </tr>
                    ))}
                    {dailyClaimedRmas.length === 0 && (
                      <tr><td colSpan="5" className="p-16 text-center text-slate-400 font-bold italic text-lg">該日期尚無領件紀錄</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="p-5 border-t border-slate-100 flex justify-between items-center bg-white rounded-b-3xl shrink-0">
              <div className="text-xs text-slate-400 font-bold hidden md:block">
                提示：可匯出 Excel 批次填寫檢修紀錄與耗用料件，完成後再匯入更新。
              </div>
              <div className="flex space-x-3">
                <label className="bg-indigo-50 text-indigo-700 border border-indigo-200 px-6 py-3 rounded-xl font-bold hover:bg-indigo-100 transition-colors shadow-sm flex items-center cursor-pointer active:scale-[0.98]">
                  <Upload size={18} className="mr-2"/> 匯入檢修紀錄
                  <input type="file" accept=".xlsx, .xls" className="hidden" onChange={handleImportDailyExcel} />
                </label>
                <button onClick={handleExportDailyExcel} className="bg-emerald-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-100 flex items-center active:scale-[0.98]">
                  <Download size={18} className="mr-2"/> 匯出 Excel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ==========================================
// 主應用程式 App Component
// ==========================================
export default function App() {
  const urlParams = new URLSearchParams(window.location.search);
  const isCustomerPortal = urlParams.get('portal') === 'customer';

  const [role, setRole] = useState(isCustomerPortal ? 'customer' : 'admin'); 
  const [user, setUser] = useState(null);
  const [rmas, setRmas] = useState([]);
  
  const [staffAccounts, setStaffAccounts] = useState([]);
  const [hasSeededStaff, setHasSeededStaff] = useState(false);

  const [staffAuth, setStaffAuth] = useState({ isLoggedIn: false, accountType: '', name: '', username: '', id: '' });
  const [loginForm, setLoginForm] = useState({ username: '', password: '', error: '' });
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ old: '', new: '', confirm: '' });

  const [engineers, setEngineers] = useState(['工程師 A', '工程師 B', '工程師 C']);
  const [csStaff, setCsStaff] = useState(['客服 A', '客服 B']);
  const [productModels, setProductModels] = useState(DEFAULT_PRODUCT_MODELS);
  const [issueTypes, setIssueTypes] = useState(DEFAULT_ISSUE_TYPES);
  const [appearanceOptions, setAppearanceOptions] = useState(DEFAULT_APPEARANCE_OPTIONS);
  const [accessoryOptions, setAccessoryOptions] = useState(DEFAULT_ACCESSORY_OPTIONS);
  const [customerNotes, setCustomerNotes] = useState('1. 請確實填寫您的聯絡資訊與收件地址。\n2. 若無完整序號(SN)將可能影響保固權益。\n3. 送修前請務必備份個人資料，檢修過程中資料遺失恕不負責。');
  
  const [activeEngineer, setActiveEngineer] = useState('');
  const [systemMsg, setSystemMsg] = useState(null); 
  const [hasSeeded, setHasSeeded] = useState(false);

  const showMessage = (text, type = 'success') => {
    setSystemMsg({ text, type });
    setTimeout(() => setSystemMsg(null), 3000);
  };

  const generateId = (prefix) => `${prefix}-${Math.floor(100000 + Math.random() * 900000)}`;

  useEffect(() => {
    if (!auth) return;
    const initAuth = async () => {
      if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
        await signInWithCustomToken(auth, __initial_auth_token);
      } else {
        await signInAnonymously(auth);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user || !db) return;
    
    const rmasRef = collection(db, 'artifacts', appId, 'public', 'data', 'rmas');
    const unsubRmas = onSnapshot(rmasRef, (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      data.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      setRmas(data);

      if (snapshot.empty && !hasSeeded) {
        setHasSeeded(true);
        saveEngineersList(['工程師 A', '工程師 B', '工程師 C']);
        saveOptionsList({ 
            productModels: DEFAULT_PRODUCT_MODELS, 
            issueTypes: DEFAULT_ISSUE_TYPES,
            appearanceOptions: DEFAULT_APPEARANCE_OPTIONS,
            accessoryOptions: DEFAULT_ACCESSORY_OPTIONS
        });
        const initialRmas = [
          { id: 'RMA-20231001-01', customerName: '王小明', phone: '0912345678', email: 'ming@example.com', lineId: 'wang_super', address: '台北市信義區市府路1號', productCategory: '筆記型電腦系列', productModel: 'Gaming Laptop Pro', sn: 'SN-99887766', purchaseDate: '2023-01-15', warrantyStatus: '保固內', appearance: '無明顯外傷', accessories: '變壓器, 電源線', issueCategory: '電源與開機', issueType: '無法開機/斷電', issue: '開機無畫面，風扇狂轉', status: 2, inboundTracking: 'TRK-IN-889900', outboundTracking: null, repairNotes: '', partsUsed: '', assignedEngineer: null, createdAt: new Date().toLocaleDateString(), receivedAt: null, assignedAt: null, completedAt: null, isUrgent: true, timestamp: Date.now() },
          { id: 'RMA-20231001-02', customerName: '陳小姐', phone: '0987654321', email: '', lineId: 'chen_777', address: '台中市西屯區台灣大道三段99號', productCategory: '電腦周邊配件', productModel: '無線滑鼠', sn: 'MS-112233', purchaseDate: '2021-08-20', warrantyStatus: '已過保', appearance: '刮傷', accessories: '無附件', issueCategory: '外觀與結構', issueType: '按鍵損壞', issue: '滾輪失效且左鍵連點', status: 3, inboundTracking: 'TRK-IN-112233', outboundTracking: null, repairNotes: '', partsUsed: '', assignedEngineer: '工程師 B', createdAt: new Date().toLocaleDateString(), receivedDate: new Date().toLocaleDateString(), receivedAt: new Date().toLocaleString(), assignedAt: new Date(Date.now() - 7200000).toLocaleString(), assignedTimestamp: Date.now() - 7200000, completedAt: null, isUrgent: false, timestamp: Date.now() - 1000 }
        ];
        initialRmas.forEach(r => saveRma(r));
      }
    }, console.error);

    const staffRef = collection(db, 'artifacts', appId, 'public', 'data', 'staff_accounts');
    const unsubStaff = onSnapshot(staffRef, (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setStaffAccounts(data);
      
      if (snapshot.empty && !hasSeededStaff) {
        setHasSeededStaff(true);
        const initialStaff = [
          { id: 'acc-admin', username: 'admin', password: 'admin', role: 'admin', name: '系統管理員', status: 'active' },
          { id: 'acc-supervisor', username: 'supervisor', password: 'supervisor', role: 'supervisor', name: '主管', status: 'active' },
          { id: 'acc-leader', username: 'leader', password: 'leader', role: 'team_leader', name: '維修組長', status: 'active' },
          { id: 'acc-cs', username: 'cs', password: 'cs', role: 'customer_service', name: '客服人員', status: 'active' },
          { id: 'acc-warehouse', username: 'warehouse', password: 'warehouse', role: 'warehouse', name: '倉管人員', status: 'active' },
          { id: 'acc-engineer', username: 'engineer', password: 'engineer', role: 'engineer', name: '測試工程師', status: 'active' }
        ];
        initialStaff.forEach(acc => setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'staff_accounts', acc.id), acc));
      }
    }, console.error);

    const engRef = doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'engineers');
    const unsubEng = onSnapshot(engRef, (docSnap) => {
      if (docSnap.exists() && docSnap.data().list) {
        setEngineers(docSnap.data().list);
      }
    }, console.error);

    const csRef = doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'cs_staff');
    const unsubCs = onSnapshot(csRef, (docSnap) => {
      if (docSnap.exists() && docSnap.data().list) {
        setCsStaff(docSnap.data().list);
      }
    }, console.error);

    const optionsRef = doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'options');
    const unsubOptions = onSnapshot(optionsRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.productModels) {
            if (data.productModels.length > 0 && typeof data.productModels[0] === 'string') {
                setProductModels([{ category: '未分類機型', items: data.productModels }]);
            } else {
                setProductModels(data.productModels);
            }
        }
        if (data.issueTypes) {
            if (data.issueTypes.length > 0 && typeof data.issueTypes[0] === 'string') {
                setIssueTypes([{ category: '未分類問題', items: data.issueTypes }]);
            } else {
                setIssueTypes(data.issueTypes);
            }
        }
        if (data.appearanceOptions) {
            setAppearanceOptions(data.appearanceOptions);
        }
        if (data.accessoryOptions) {
            setAccessoryOptions(data.accessoryOptions);
        }
        if (data.customerNotes !== undefined) {
            setCustomerNotes(data.customerNotes);
        }
      }
    }, console.error);

    return () => { unsubRmas(); unsubEng(); unsubCs(); unsubOptions(); unsubStaff(); };
  }, [user]);

  useEffect(() => {
    if (activeEngineer && !engineers.includes(activeEngineer)) {
      setActiveEngineer('');
    }
  }, [engineers, activeEngineer]);

  const saveRma = async (rma) => {
    if (!rma.timestamp) rma.timestamp = Date.now();
    
    const currentUser = staffAuth.isLoggedIn ? staffAuth.name : '客戶 / 系統';
    rma.lastModifiedBy = currentUser;
    rma.lastModifiedAt = new Date().toLocaleString();

    const oldRma = rmas.find(r => r.id === rma.id);
    if (oldRma) {
      const changes = [];
      Object.keys(FIELD_NAMES).forEach(field => {
        const oldVal = oldRma[field] || '';
        const newVal = rma[field] || '';
        if (oldVal !== newVal) {
          changes.push({ field, oldValue: oldVal, newValue: newVal });
        }
      });
      if (changes.length > 0) {
        const newLog = { modifiedAt: rma.lastModifiedAt, modifiedBy: currentUser, changes };
        rma.history = [...(oldRma.history || []), newLog];
      } else {
        rma.history = oldRma.history || [];
      }
    } else {
      rma.history = [];
    }

    if (user && db) {
      try {
        const rmaRef = doc(db, 'artifacts', appId, 'public', 'data', 'rmas', rma.id);
        await setDoc(rmaRef, rma);
        return true;
      } catch (err) {
        console.error(err);
        showMessage("儲存失敗：無權限或網路錯誤", "error");
        return false;
      }
    } else {
      setRmas(prev => {
        const idx = prev.findIndex(r => r.id === rma.id);
        if (idx > -1) {
          const next = [...prev];
          next[idx] = rma;
          return next.sort((a,b) => b.timestamp - a.timestamp);
        }
        return [rma, ...prev].sort((a,b) => b.timestamp - a.timestamp);
      });
      return true;
    }
  };

  const removeRma = async (id) => {
    if (user && db) {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'rmas', id));
    }
  };

  const saveEngineersList = async (newList) => {
    if (user && db) await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'engineers'), { list: newList });
  };

  const saveCsStaffList = async (newList) => {
    if (user && db) await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'cs_staff'), { list: newList });
  };

  const saveOptionsList = async (newOptions) => {
    if (user && db) await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'options'), newOptions, { merge: true });
  };

  const handleExportExcel = async (dataToExport, filename) => {
    try {
      const XLSX = await import('https://cdn.sheetjs.com/xlsx-0.20.0/package/xlsx.mjs');
      const headers = ['案件編號', '建檔日期', '客戶姓名', '電話', '電子信箱', 'LINE ID', '收件地址', '產品類別', '產品型號', '機器序號', '購買日期', '保固狀態', '故障類別', '故障項目', '故障描述', '負責人員', '狀態碼', '耗用料件', '維修紀錄', '來程物流', '回程物流', '派件時間', '完修時間', '急件標記', '外觀狀況', '隨附配件', '維修報價', '付款方式', '發票類型', '發票號碼'];
      const rows = dataToExport.map(r => [
        r.id, r.createdAt, r.customerName, r.phone, r.email || '', r.lineId, r.address, r.productCategory, r.productModel, r.sn, r.purchaseDate || '', r.warrantyStatus || '待確認', r.issueCategory, r.issueType, r.issue, r.assignedEngineer, r.status, r.partsUsed, r.repairNotes, r.inboundTracking, r.outboundTracking, r.assignedAt, r.completedAt, r.isUrgent ? '是' : '否', r.appearance || '', r.accessories || '', r.repairCost || 0, r.paymentMethod || '未確認/未付款', r.invoiceType || '未開立', r.invoiceNumber || ''
      ]);
      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "RMA_Data");
      XLSX.writeFile(wb, `${filename}_${new Date().toISOString().slice(0,10)}.xlsx`);
      showMessage('Excel 匯出成功！');
    } catch (error) {
      showMessage('Excel 匯出失敗', 'error');
    }
  };

  const handleImportExcel = async (e, onComplete) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const XLSX = await import('https://cdn.sheetjs.com/xlsx-0.20.0/package/xlsx.mjs');
      const reader = new FileReader();
      reader.onload = async (event) => {
        const data = new Uint8Array(event.target.result);
        const workbook = XLSX.read(data, {type: 'array'});
        const ws = workbook.Sheets[workbook.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json(ws, {header: 1});
        
        if (json.length < 2) {
            showMessage("匯入失敗：格式不符或空資料", "error");
            return;
        }
        
        const importedData = json.slice(1).filter(row => row.length > 0).map(c => {
          return {
            id: c[0] || generateId('RMA'),
            createdAt: c[1] || new Date().toLocaleDateString(),
            customerName: c[2] || '未填寫',
            phone: c[3] || '',
            email: c[4] || '',
            lineId: c[5] || '',
            address: c[6] || '',
            productCategory: c[7] || '',
            productModel: c[8] || '未填寫',
            sn: c[9] || '',
            purchaseDate: c[10] || '',
            warrantyStatus: c[11] || '待確認',
            issueCategory: c[12] || '',
            issueType: c[13] || '其他',
            issue: c[14] || '',
            assignedEngineer: c[15] || null,
            status: parseInt(c[16]) || 1,
            partsUsed: c[17] || '',
            repairNotes: c[18] || '',
            inboundTracking: c[19] || null,
            outboundTracking: c[20] || null,
            assignedAt: c[21] || null,
            completedAt: c[22] || null,
            isUrgent: c[23] === '是',
            appearance: c[24] || '',
            accessories: c[25] || '',
            repairCost: Number(c[26]) || 0,
            paymentMethod: c[27] || '未確認/未付款',
            invoiceType: c[28] || '未開立',
            invoiceNumber: c[29] || '',
            timestamp: Date.now()
          };
        });

        let newCount = 0;
        let updateCount = 0;
        const promises = importedData.map(item => {
          const existing = rmas.find(r => r.id === item.id);
          if (existing) {
            updateCount++;
            return saveRma({ ...existing, ...item });
          } else {
            newCount++;
            return saveRma(item);
          }
        });
        await Promise.all(promises);
        if (onComplete) onComplete(newCount, updateCount);
      };
      reader.readAsArrayBuffer(file);
    } catch(err) {
      showMessage('Excel 匯入失敗', 'error');
    }
    e.target.value = null; 
  };

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    const { username, password } = loginForm;
    let targetAccount = staffAccounts.find(acc => acc.username === username && acc.password === password && acc.status === 'active');
    
    if (!targetAccount && staffAccounts.length === 0) {
      if (username === 'admin' && password === 'admin') targetAccount = { id: 'acc-admin', username: 'admin', role: 'admin', name: '系統管理員' };
      else if (username === 'supervisor' && password === 'supervisor') targetAccount = { id: 'acc-supervisor', username: 'supervisor', role: 'supervisor', name: '主管' };
      else if (username === 'leader' && password === 'leader') targetAccount = { id: 'acc-leader', username: 'leader', role: 'team_leader', name: '維修組長' };
      else if (username === 'cs' && password === 'cs') targetAccount = { id: 'acc-cs', username: 'cs', role: 'customer_service', name: '客服人員' };
      else if (username === 'warehouse' && password === 'warehouse') targetAccount = { id: 'acc-warehouse', username: 'warehouse', role: 'warehouse', name: '倉管人員' };
      else if (username === 'engineer' && password === 'engineer') targetAccount = { id: 'acc-engineer', username: 'engineer', role: 'engineer', name: '測試工程師' };
    }

    if (targetAccount) {
        setStaffAuth({ isLoggedIn: true, accountType: targetAccount.role, name: targetAccount.name, username: targetAccount.username, id: targetAccount.id });
        setRole(targetAccount.role);
    } else {
        setLoginForm({ ...loginForm, error: '登入失敗！帳號密碼錯誤或帳號已被停用。' });
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    const currentAcc = staffAccounts.find(acc => acc.id === staffAuth.id);
    
    if (!currentAcc || currentAcc.password !== passwordForm.old) {
        showMessage('原密碼錯誤！請重新確認。', 'error');
        return;
    }
    if (passwordForm.new !== passwordForm.confirm) {
        showMessage('新密碼與確認密碼不一致！', 'error');
        return;
    }
    if (passwordForm.new.length < 4) {
        showMessage('新密碼長度至少需 4 個字元！', 'error');
        return;
    }

    try {
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'staff_accounts', staffAuth.id), {
            ...currentAcc,
            password: passwordForm.new
        });
        showMessage('密碼變更成功！請妥善保管新密碼。');
        setIsPasswordModalOpen(false);
        setPasswordForm({ old: '', new: '', confirm: '' });
    } catch(err) {
        showMessage('密碼更新失敗，請檢查網路連線', 'error');
    }
  };

  const renderStaffLoginView = () => (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 selection:bg-indigo-500 selection:text-white">
       <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 sm:p-10 animate-in fade-in zoom-in duration-500">
           <div className="flex justify-center mb-6">
              <div className="bg-slate-900 p-3 rounded-2xl text-white shadow-xl rotate-3"><Package size={32}/></div>
           </div>
           <h2 className="text-2xl font-black text-center text-slate-800 mb-1">Axiom 維修管理系統</h2>
           <p className="text-center text-slate-400 text-sm font-bold tracking-widest uppercase mb-8">Staff Portal Login</p>
            
           <form onSubmit={handleLoginSubmit} className="space-y-5">
               {loginForm.error && (
                   <div className="bg-rose-50 text-rose-600 text-sm p-3 rounded-xl font-bold flex items-center border border-rose-100">
                       <AlertCircle size={16} className="mr-2 shrink-0"/> {loginForm.error}
                   </div>
               )}
               <div>
                   <label className="block text-xs font-black text-slate-500 uppercase tracking-widest mb-2">員工帳號</label>
                   <input 
                     type="text" 
                     className="w-full border-2 border-slate-200 p-3.5 rounded-xl focus:border-indigo-500 outline-none transition-colors font-mono font-bold"
                     placeholder="請輸入帳號"
                     value={loginForm.username}
                     onChange={(e) => setLoginForm({...loginForm, username: e.target.value, error: ''})}
                   />
               </div>
               <div>
                   <label className="block text-xs font-bold text-slate-500 mb-2">登入密碼</label>
                   <input 
                     type="password" 
                     className="w-full border-2 border-slate-200 p-3.5 rounded-xl focus:border-indigo-500 outline-none transition-colors font-mono font-bold"
                     placeholder="••••••••"
                     value={loginForm.password}
                     onChange={(e) => setLoginForm({...loginForm, password: e.target.value, error: ''})}
                   />
               </div>
               <button type="submit" className="w-full bg-indigo-600 text-white py-4 rounded-xl font-black text-lg shadow-lg shadow-indigo-200 hover:bg-indigo-700 active:scale-[0.98] transition-all">
                   登入系統
               </button>
           </form>
       </div>
    </div>
  );

  const ctx = {
    user, db, appId, rmas, staffAccounts, engineers, csStaff, productModels, issueTypes, appearanceOptions, accessoryOptions, customerNotes,
    saveRma, removeRma, saveEngineersList, saveCsStaffList, saveOptionsList, generateId, showMessage, 
    role, handleExportExcel, handleImportExcel, activeEngineer, setActiveEngineer
  };

  if (!isCustomerPortal && !staffAuth.isLoggedIn) {
      return renderStaffLoginView();
  }

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-20 selection:bg-indigo-100 selection:text-indigo-700 print:bg-white print:pb-0 print:min-h-0" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
      <Toast msg={systemMsg} />
      
      <datalist id="issue-types">
        {Array.isArray(issueTypes) && issueTypes.map(group => Array.isArray(group.items) && group.items.map(item => <option key={`${group.category}-${item}`} value={item}>{group.category} - {item}</option>))}
      </datalist>
      <datalist id="spare-parts">
        {SPARE_PARTS.map(p => <option key={p} value={p} />)}
      </datalist>

      {!isCustomerPortal && (
        <nav className="bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-40 p-4 shadow-sm print:hidden">
          <div className="container mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center space-x-3">
                  <div className="bg-slate-900 p-2 rounded-xl text-white shadow-xl rotate-3 hover:rotate-0 transition-transform"><Package size={20}/></div>
                  <div>
                  <h1 className="text-xl font-black tracking-tighter text-slate-800 leading-none">Axiom 維修物流管理系統</h1>
                  <span className="text-[9px] font-black text-indigo-500 uppercase tracking-[0.2em] mt-1 block">Cloud Firebase Edition</span>
              </div>
          </div>
          
          <div className="flex items-center space-x-4">
             <div className="hidden md:flex items-center space-x-1.5 px-3 py-1 bg-slate-100 rounded-full border border-slate-200">
                 <span className={`flex h-2 w-2 rounded-full ${user ? 'bg-emerald-500' : 'bg-rose-500'} animate-pulse`}></span>
                 <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">{user ? 'CLOUD CONNECTED' : 'CONNECTING...'}</span>
                 <Cloud size={12} className={user ? 'text-emerald-500' : 'text-slate-400'} />
             </div>

             {staffAuth.isLoggedIn && (
               <div className="hidden lg:flex items-center space-x-1.5 px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full border border-indigo-200 shadow-sm animate-in fade-in zoom-in">
                 <User size={12} />
                 <span className="text-xs font-bold tracking-wide">{staffAuth.name}</span>
               </div>
             )}

             <div className="flex items-center space-x-2">
                 {(staffAuth.accountType === 'admin' || staffAuth.accountType === 'supervisor' || staffAuth.accountType === 'team_leader' || staffAuth.accountType === 'customer_service') ? (
                     <div className="bg-slate-100 p-1 rounded-2xl flex items-center border border-slate-200 shadow-inner">
                        {[
                          ...(staffAuth.accountType === 'admin' ? [{ id: 'admin', icon: <Monitor size={14}/>, label: '系統管理員' }] : []),
                          ...(staffAuth.accountType === 'supervisor' ? [{ id: 'supervisor', icon: <Shield size={14}/>, label: '主管' }] : []),
                          ...(staffAuth.accountType === 'team_leader' ? [{ id: 'team_leader', icon: <Users size={14}/>, label: '組長' }] : []),
                          { id: 'customer_service', icon: <Phone size={14}/>, label: '客服人員' },
                          { id: 'warehouse', icon: <Truck size={14}/>, label: '物流倉管' },
                          { id: 'engineer', icon: <Wrench size={14}/>, label: '維修工程師' },
                          { id: 'customer', icon: <Search size={14}/>, label: '客戶前台' }
                        ].map(item => (
                          <button 
                            key={item.id}
                            onClick={() => setRole(item.id)}
                            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition-all ${role === item.id ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200/50'}`}
                          >
                            {item.icon} <span className="hidden lg:inline">{item.label}</span>
                          </button>
                         ))}
                     </div>
                 ) : staffAuth.accountType === 'engineer' ? (
                     <div className="bg-slate-100 p-1 rounded-2xl flex items-center border border-slate-200 shadow-inner">
                        <button onClick={() => setRole('engineer')} className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition-all ${role === 'engineer' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200/50'}`}>
                            <Wrench size={14}/> <span className="hidden lg:inline">維修工程師</span>
                        </button>
                        <button onClick={() => setRole('engineer_admin')} className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition-all ${role === 'engineer_admin' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200/50'}`}>
                            <Clipboard size={14}/> <span className="hidden lg:inline">雲端總表 (唯讀)</span>
                        </button>
                     </div>
                 ) : (
                     <div className="bg-slate-100 pl-4 pr-3 py-1.5 rounded-2xl border border-slate-200 shadow-inner flex items-center">
                        <span className="text-sm font-black text-indigo-700 flex items-center">
                            {role === 'warehouse' ? <Truck size={16} className="mr-1.5"/> : <Wrench size={16} className="mr-1.5"/>}
                            {role === 'warehouse' ? '物流倉管' : '維修工程師'}
                        </span>
                     </div>
                 )}
                 
                <button 
                    onClick={() => setIsPasswordModalOpen(true)}
                    className="bg-white text-slate-600 px-4 py-1.5 rounded-xl text-xs font-bold shadow-sm border border-slate-200 hover:bg-slate-50 hover:border-slate-300 transition-colors ml-2"
                >
                    變更密碼
                </button>

                <button 
                    onClick={() => { 
                        setStaffAuth({ isLoggedIn: false, accountType: '', name: '', username: '', id: '' }); 
                        setRole('admin'); 
                        setLoginForm({ username: '', password: '', error: '' }); 
                    }}
                    className="bg-rose-50 text-rose-600 px-4 py-1.5 rounded-xl text-xs font-bold shadow-sm border border-rose-100 hover:bg-rose-100 hover:border-rose-200 transition-colors ml-2"
                >
                    登出
                </button>
             </div>
          </div>
        </div>
      </nav>
      )}

      <main className="container mx-auto p-4 md:p-8 animate-in fade-in duration-500 print:p-0 print:m-0 print:w-full print:max-w-none">
        {!user && <div className="py-20 text-center text-slate-400 font-bold animate-pulse">正在與 Firebase 雲端資料庫連線...</div>}
        {user && (
          <>
            {role === 'customer' && <CustomerView ctx={ctx} />}
            {(role === 'admin' || role === 'supervisor' || role === 'team_leader' || role === 'customer_service' || role === 'engineer_admin') && <AdminView ctx={ctx} />}
            {role === 'warehouse' && <WarehouseView ctx={ctx} />}
            {role === 'engineer' && <EngineerView ctx={ctx} />}
          </>
        )}
      </main>

      {/* 變更密碼彈窗 */}
      {isPasswordModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[500] p-4 print:hidden">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm flex flex-col p-8 animate-in zoom-in duration-200 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1.5 bg-indigo-500"></div>
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-black text-slate-800 flex items-center tracking-tight">
                <Shield className="mr-2 text-indigo-500" size={24}/> 變更個人密碼
              </h3>
              <button onClick={() => { setIsPasswordModalOpen(false); setPasswordForm({ old: '', new: '', confirm: '' }); }} className="text-slate-400 hover:bg-slate-100 p-1.5 rounded-full transition-colors"><X size={20}/></button>
            </div>
            
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">請輸入原密碼</label>
                <input 
                  type="password" 
                  required
                  className="w-full border-2 border-slate-200 p-3 rounded-xl text-sm focus:border-indigo-500 outline-none font-mono tracking-widest transition-colors"
                  value={passwordForm.old}
                  onChange={(e) => setPasswordForm({...passwordForm, old: e.target.value})}
                  placeholder="••••••••"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">請輸入新密碼</label>
                <input 
                  type="password" 
                  required
                  className="w-full border-2 border-slate-200 p-3 rounded-xl text-sm focus:border-indigo-500 outline-none font-mono tracking-widest transition-colors"
                  value={passwordForm.new}
                  onChange={(e) => setPasswordForm({...passwordForm, new: e.target.value})}
                  placeholder="最少 4 個字元"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">再次確認新密碼</label>
                <input 
                  type="password" 
                  required
                  className="w-full border-2 border-slate-200 p-3 rounded-xl text-sm focus:border-indigo-500 outline-none font-mono tracking-widest transition-colors"
                  value={passwordForm.confirm}
                  onChange={(e) => setPasswordForm({...passwordForm, confirm: e.target.value})}
                  placeholder="再輸入一次新密碼"
                />
              </div>
              
              <div className="pt-4 flex space-x-3">
                <button type="button" onClick={() => { setIsPasswordModalOpen(false); setPasswordForm({ old: '', new: '', confirm: '' }); }} className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold hover:bg-slate-200 transition-colors">
                  取消
                </button>
                <button type="submit" className="flex-1 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-100 transition-all active:scale-[0.98]">
                  確認變更
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}