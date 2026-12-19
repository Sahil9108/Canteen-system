import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useCanteen } from '../../context/CanteenContext';
import { buildTableQrUrl, validateTableInput } from '../../utils/canteenLogic';

export function TablesQrTab() {
  const { db, addTable, updateTable, deleteTable, setView, pushToast } = useCanteen();

  const [newId, setNewId] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newCapacity, setNewCapacity] = useState('4');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [printMode, setPrintMode] = useState(false);

  const origin = useMemo(() => {
    const cleanPath = window.location.pathname.replace(/index\.html$/, '');
    return `${window.location.origin}${cleanPath}`;
  }, []);

  const suggestNextId = () => {
    let maxNum = 0;
    for (const t of db.tables) {
      const m = t.id.match(/(\d+)$/);
      if (m) maxNum = Math.max(maxNum, Number.parseInt(m[1], 10));
    }
    const next = `T-${String(maxNum + 1).padStart(2, '0')}`;
    setNewId(next);
    setNewLabel(`Table ${String(maxNum + 1).padStart(2, '0')} - Hall`);
  };

  const handleAddTable = (e: React.FormEvent) => {
    e.preventDefault();
    const cap = Number(newCapacity);
    const validation = validateTableInput(newId, newLabel, cap, db.tables, false);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    addTable({
      id: newId.trim().toUpperCase(),
      label: newLabel.trim(),
      capacity: Math.round(cap),
      isActive: true,
    });
    setNewId('');
    setNewLabel('');
    setNewCapacity('4');
    setErrors({});
  };

  const handleCopyUrl = async (tableId: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(tableId);
      pushToast(`Copied QR URL for ${tableId}.`, 'success');
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      pushToast(url, 'info');
    }
  };

  const handleDownloadSvg = (tableId: string) => {
    const svgEl = document.getElementById(`qr-svg-${tableId}`);
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgEl);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ou-canteen-${tableId}-qr.svg`;
    link.click();
    URL.revokeObjectURL(url);
    pushToast(`Downloaded QR code for ${tableId}.`, 'success');
  };

  if (printMode) {
    return (
      <div className="space-y-5">
        <div className="print-hidden flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
          <div>
            <h2 className="text-lg font-extrabold text-[#1E293B]">Print Table QR Sheet</h2>
            <p className="text-xs text-slate-500">
              Ready-to-cut table tent cards for all active canteen tables.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="h-10 px-4 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print Sheet
            </button>
            <button
              type="button"
              onClick={() => setPrintMode(false)}
              className="h-10 px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
              Exit Preview
            </button>
          </div>
        </div>

        <div className="print-only-sheet grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {db.tables
            .filter((t) => t.isActive)
            .map((table) => {
              const url = buildTableQrUrl(origin, table.id);
              return (
                <article
                  key={table.id}
                  className="print-card bg-white border-2 border-slate-300 rounded-2xl p-6 text-center flex flex-col items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#EA580C]">
                      {db.settings.canteenName}
                    </p>
                    <h3 className="text-2xl font-extrabold text-[#1E293B] mt-0.5">{table.id}</h3>
                    <p className="text-xs text-slate-500">{table.label}</p>
                  </div>

                  <div className="p-3 bg-white border border-slate-200 rounded-xl">
                    <QRCodeSVG value={url} size={156} level="M" includeMargin={false} />
                  </div>

                  <div>
                    <p className="text-sm font-bold text-[#1E293B]">Scan to Order — No Login</p>
                    <p className="text-[11px] font-mono text-slate-500 mt-1 break-all">{url}</p>
                  </div>
                </article>
              );
            })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#1E293B] tracking-tight">
            Tables &amp; QR Code Generator
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Each QR links directly to the zero-login menu pre-bound to that table.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPrintMode(true)}
          className="h-10 px-4 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          Print Table QR Sheet
        </button>
      </div>

      {/* Add Table Form */}
      <form
        onSubmit={handleAddTable}
        className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#1E293B]">Add New Table</h3>
          <button
            type="button"
            onClick={suggestNextId}
            className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] cursor-pointer"
          >
            Auto-fill next ID
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label htmlFor="table-id-input" className="block text-xs font-medium text-slate-600 mb-1">
              Table ID
            </label>
            <input
              id="table-id-input"
              type="text"
              value={newId}
              onChange={(e) => setNewId(e.target.value)}
              placeholder="T-11"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
            />
            {errors.id && <p role="alert" className="text-xs text-red-600 mt-1">{errors.id}</p>}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="table-label-input" className="block text-xs font-medium text-slate-600 mb-1">
              Display Label
            </label>
            <input
              id="table-label-input"
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Table 11 - Terrace"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
            />
            {errors.label && <p role="alert" className="text-xs text-red-600 mt-1">{errors.label}</p>}
          </div>

          <div>
            <label htmlFor="table-cap-input" className="block text-xs font-medium text-slate-600 mb-1">
              Capacity
            </label>
            <div className="flex gap-2">
              <input
                id="table-cap-input"
                type="number"
                min="1"
                max="30"
                value={newCapacity}
                onChange={(e) => setNewCapacity(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
              />
              <button
                type="submit"
                className="h-10 px-4 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>
            {errors.capacity && (
              <p role="alert" className="text-xs text-red-600 mt-1">{errors.capacity}</p>
            )}
          </div>
        </div>
      </form>

      {/* Tables QR Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {db.tables.map((table) => {
          const qrUrl = buildTableQrUrl(origin, table.id);
          return (
            <article
              key={table.id}
              className={`bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-3 ${
                table.isActive ? '' : 'opacity-65'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold font-mono text-[#1E293B]">
                    {table.id}
                  </h3>
                  <p className="text-xs text-slate-500 truncate">
                    {table.label} · {table.capacity} seats
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => updateTable({ ...table, isActive: !table.isActive })}
                  className={`h-7 px-2.5 rounded-md text-xs font-semibold border cursor-pointer shrink-0 ${
                    table.isActive
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-slate-100 border-slate-300 text-slate-600'
                  }`}
                >
                  {table.isActive ? 'Active' : 'Inactive'}
                </button>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                <div className="p-2 bg-white rounded-lg border border-slate-200 shrink-0">
                  <QRCodeSVG id={`qr-svg-${table.id}`} value={qrUrl} size={84} level="M" />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="font-mono text-[11px] text-slate-600 break-all line-clamp-2">
                    {qrUrl}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(table.id, qrUrl)}
                      className="h-7 px-2.5 rounded bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === table.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      Copy URL
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadSvg(table.id)}
                      className="h-7 px-2.5 rounded bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      SVG
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setView('customer', table.id)}
                  className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] inline-flex items-center gap-1 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Test Customer View
                </button>
                <button
                  type="button"
                  onClick={() => deleteTable(table.id)}
                  aria-label={`Remove table ${table.id}`}
                  className="h-8 px-2.5 rounded-md text-xs font-semibold text-red-600 hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
