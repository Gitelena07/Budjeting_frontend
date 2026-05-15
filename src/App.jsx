import { useEffect, useState } from 'react';
import axios from 'axios';

function App() {
  const [view, setView] = useState('management'); 
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [globalLimit, setGlobalLimit] = useState(2000000); 

  const [form, setForm] = useState({ budgetId: '', categoryId: '', amount: 0, type: 'PLAN', date: '' });

  const loadAllData = async () => {
    try {
      const bRes = await axios.get('http://localhost:8080/api/budgets');
      const cRes = await axios.get('http://localhost:8080/api/dictionaries/categories');
      const eRes = await axios.get('http://localhost:8080/api/expenses');
      setBudgets(bRes.data);
      setCategories(cRes.data);
      setExpenses(eRes.data);
    } catch (err) { console.error("Load Error:", err); }
  };

  useEffect(() => {
    const init = async () => { await loadAllData(); };
    init();
  }, []);

  // --- NEW RESET FUNCTION ---
  const handleReset = async () => {
    if (window.confirm("Are you sure? This will delete all expenses and restore initial balances.")) {
      try {
        await axios.post('http://localhost:8080/api/budgets/reset');
        await loadAllData();
        alert("System has been reset!");
      } catch (err) { console.error("Reset error:", err); }
    }
  };

  const handleUpdateAllocation = async (id, newVal) => {
    try {
      await axios.patch(`http://localhost:8080/api/budgets/${id}/allocate`, newVal, 
        { headers: { 'Content-Type': 'application/json' } });
      await loadAllData();
    } catch (err) { console.error(err); }
  };

  const handleCreateExpense = async (e) => {
    e.preventDefault();
    try {
      await axios.post('http://localhost:8080/api/expenses', {
        amount: parseFloat(form.amount),
        type: form.type,
        plannedDate: form.date,
        budget: { id: parseInt(form.budgetId) }
      });
      await loadAllData();
      setForm({ budgetId: '', categoryId: '', amount: 0, type: 'PLAN', date: '' });
      setView('management');
    } catch (err) { console.error(err); }
  };

  // --- BUSINESS MATH ---
  const totalFactSpent = budgets.reduce((a, b) => a + (b.actualTotal - b.actualRemaining), 0);
  const globalCashRemaining = globalLimit - totalFactSpent;
  const cashUsagePct = globalLimit > 0 ? ((totalFactSpent / globalLimit) * 100).toFixed(2) : 0;
  const globalSafeRemaining = budgets.reduce((a, b) => a + (b.plannedRemaining || 0), 0) + (globalLimit - budgets.reduce((a,b) => a + (b.plannedTotal || 0), 0));
  const totalUsagePct = globalLimit > 0 ? (((globalLimit - globalSafeRemaining) / globalLimit) * 100).toFixed(2) : 0;
  const reservedForFuture = globalCashRemaining - globalSafeRemaining;
  const isOverrun = globalSafeRemaining < 0;

  return (
    <div style={{ backgroundColor: '#121212', color: '#d4d4d4', minHeight: '100vh', padding: '30px', fontFamily: 'monospace' }}>
      
      <nav style={{ marginBottom: '30px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button onClick={() => setView('management')} style={navBtn(view === 'management')}>1. DASHBOARD</button>
          <button onClick={() => setView('expenses')} style={navBtn(view === 'expenses')}>2. NEW COST</button>
          <button onClick={() => setView('report')} style={navBtn(view === 'report')}>3. REPORT</button>
        </div>
        
        {/* RESET BUTTON */}
        <button onClick={handleReset} style={{ background: '#c0392b', color: '#fff', border: 'none', padding: '10px 20px', cursor: 'pointer', borderRadius: '4px', fontWeight: 'bold' }}>
          RESET ALL DATA
        </button>
      </nav>

      {view === 'management' ? (
        <section>
          {/* --- GLOBAL TREASURY --- */}
          <div style={{ border: `1px solid ${isOverrun ? '#ff5252' : '#333'}`, padding: '25px', marginBottom: '30px', background: '#1a1a1a', borderRadius: '8px' }}>
            <h4 style={{ color: '#00aaff', marginTop: 0, marginBottom: '20px' }}>GLOBAL ENTERPRISE TREASURY</h4>
            <div style={rowStyle}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <span style={{ marginRight: '10px' }}>ANNUAL BUDGET:</span>
                <span style={{ color: '#00aaff', fontWeight: 'bold' }}>$</span>
                <input type="number" value={globalLimit} onChange={e => setGlobalLimit(e.target.value)} style={topInp} />
              </div>
              <span>CASH REMAINING: <b style={{color: '#4ec9b0'}}>${globalCashRemaining.toLocaleString()}</b></span>
              <span style={{color: '#4ec9b0', width: '80px', textAlign: 'right'}}>{cashUsagePct}%</span>
            </div>
            <div style={{ ...rowStyle, marginTop: '15px', paddingTop: '15px', borderTop: '1px solid #222' }}>
              <span>SAFE (PLANNED) REMAINING: <b style={{color: isOverrun ? '#ff5252' : '#ce9178'}}>${globalSafeRemaining.toLocaleString()}</b></span>
              <span>RESERVED BY FUTURE PLANS: <b>${reservedForFuture.toLocaleString()}</b></span>
              <span style={{color: isOverrun ? '#ff5252' : '#ce9178', width: '80px', textAlign: 'right'}}>{totalUsagePct}%</span>
            </div>
          </div>

          {/* --- DEPARTMENTS --- */}
          <h3 style={{ marginBottom: '15px', fontSize: '16px' }}>DEPARTMENT BREAKDOWN</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
            {budgets.map(b => (
              <div key={b.id} style={deptCard}>
                <div style={smallRow}>
                  <b style={{ color: '#9cdcfe' }}>{b.department?.name}</b>
                  <span style={{ fontSize: '10px', color: '#444' }}>{b.department?.code}</span>
                </div>
                <div style={{ ...smallRow, marginTop: '10px' }}>
                  <span>Initial Allocation:</span>
                  <div style={{ borderBottom: '1px solid #333' }}>
                    <span>$</span>
                    <input type="number" defaultValue={b.plannedTotal} onBlur={(e) => handleUpdateAllocation(b.id, e.target.value)} style={inlineInp} />
                  </div>
                </div>
                <div style={smallRow}>
                  <span>Unified Balance:</span>
                  <b style={{ color: '#4ec9b0' }}>${b.plannedRemaining?.toLocaleString()}</b>
                </div>
                <div style={progBase}><div style={{ ...progFill, width: `${((b.plannedTotal - b.plannedRemaining)/b.plannedTotal * 100)}%`, background: '#007acc' }}></div></div>
              </div>
            ))}
          </div>
        </section>
      ) : view === 'expenses' ? (
        <section style={formCard}>
          <h2 style={{ textAlign: 'center', color: '#00aaff' }}>NEW TRANSACTION</h2>
          <form onSubmit={handleCreateExpense} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            <label>Dept (CFO):</label>
            <select style={inp} value={form.budgetId} onChange={e => setForm({...form, budgetId: e.target.value})} required>
              <option value="">-- Select --</option>
              {budgets.map(b => <option key={b.id} value={b.id}>{b.department?.name}</option>)}
            </select>
            <label>Article:</label>
            <select style={inp} value={form.categoryId} onChange={e => setForm({...form, categoryId: e.target.value})} required>
              <option value="">-- Select --</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.code} - {c.name}</option>)}
            </select>
            <label>Type:</label>
            <select style={inp} value={form.type} onChange={e => setForm({...form, type: e.target.value})}>
              <option value="FACT">Direct Payment (Fact)</option>
              <option value="PLAN">Future Reservation (Plan)</option>
            </select>
            <label>Date:</label>
            <input type="date" style={inp} value={form.date} onChange={e => setForm({...form, date: e.target.value})} required />
            <label>Amount:</label>
            <input type="number" step="0.01" style={inp} value={form.amount} onChange={e => setForm({...form, amount: e.target.value})} required />
            <button type="submit" style={subBtn}>SUBMIT</button>
          </form>
        </section>
      ) : (
        <section>
          <h2 style={{ color: '#00aaff', textAlign: 'center' }}>TRANSACTION REPORT</h2>
          <h3 style={{ color: '#4ec9b0', fontSize: '14px', marginTop: '30px' }}>ACTUAL SPENDING HISTORY (CASH)</h3>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', marginBottom: '40px' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #444', color: '#666' }}>
                <th style={{ padding: '10px' }}>Date</th>
                <th>Department</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {expenses.filter(e => e.type === 'FACT').map(e => (
                <tr key={e.id} style={{ borderBottom: '1px solid #222' }}>
                  <td style={{ padding: '10px' }}>{e.plannedDate}</td>
                  <td>{e.budget?.department?.name}</td>
                  <td>${(e.amount || 0).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3 style={{ color: '#ce9178', fontSize: '14px' }}>FUTURE PLANNING (RESERVATIONS)</h3>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #444', color: '#666' }}>
                <th style={{ padding: '10px' }}>Date</th>
                <th>Department</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {expenses.filter(e => e.type === 'PLAN').map(e => (
                <tr key={e.id} style={{ borderBottom: '1px solid #222' }}>
                  <td style={{ padding: '10px' }}>{e.plannedDate}</td>
                  <td>{e.budget?.department?.name}</td>
                  <td>${(e.amount || 0).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}

// Styles
const navBtn = (act) => ({ padding: '10px 20px', background: act ? '#007acc' : '#333', color: '#fff', border: 'none', cursor: 'pointer', borderRadius: '4px' });
const rowStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center' };
const topInp = { background: 'none', border: 'none', color: '#00aaff', fontSize: '18px', fontWeight: 'bold', width: '150px', outline: 'none' };
const deptCard = { border: '1px solid #333', padding: '15px', background: '#1a1a1a', borderRadius: '6px' };
const smallRow = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' };
const inlineInp = { background: 'none', color: '#9cdcfe', border: 'none', padding: '4px', width: '100px', textAlign: 'right', outline: 'none' };
const progBase = { height: '4px', background: '#222', borderRadius: '2px', overflow: 'hidden', marginTop: '10px' };
const progFill = { height: '100%', transition: 'width 0.4s' };
const formCard = { maxWidth: '400px', margin: '0 auto', background: '#1a1a1a', padding: '30px', border: '1px solid #333', borderRadius: '8px' };
const inp = { width: '100%', padding: '10px', background: '#222', color: '#fff', border: '1px solid #333', outline: 'none' };
const subBtn = { padding: '15px', background: '#4ec9b0', color: '#000', fontWeight: 'bold', border: 'none', cursor: 'pointer', width: '100%' };

export default App;