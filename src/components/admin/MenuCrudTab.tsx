import { useMemo, useState } from 'react';
import { FolderPlus, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useCanteen } from '../../context/CanteenContext';
import type { MenuItem } from '../../types';
import { filterMenuItems, formatINR, validateMenuItem } from '../../utils/canteenLogic';
import { FoodVisual } from '../shared/FoodVisual';
import { VegIndicator } from '../shared/VegIndicator';

interface MenuFormState {
  id?: string;
  name: string;
  category: string;
  price: string;
  description: string;
  imageUrl: string;
  isVeg: boolean;
  isAvailable: boolean;
}

export function MenuCrudTab() {
  const {
    db,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    toggleMenuItemAvailability,
    addCategory,
    renameCategory,
    deleteCategory,
  } = useCanteen();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<MenuFormState>({
    name: '',
    category: db.categories[0] ?? 'Snacks',
    price: '',
    description: '',
    imageUrl: '',
    isVeg: true,
    isAvailable: true,
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [newCategoryName, setNewCategoryName] = useState('');
  const [showCategories, setShowCategories] = useState(false);
  const [editingCategory, setEditingCategory] = useState<{ oldName: string; draft: string } | null>(null);

  const items = useMemo(
    () => filterMenuItems(db.menuItems, { search, category: categoryFilter }),
    [categoryFilter, db.menuItems, search],
  );

  const openAddModal = () => {
    setForm({
      name: '',
      category: db.categories[0] ?? 'Snacks',
      price: '',
      description: '',
      imageUrl: '',
      isVeg: true,
      isAvailable: true,
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const openEditModal = (item: MenuItem) => {
    setForm({
      id: item.id,
      name: item.name,
      category: item.category,
      price: String(item.price),
      description: item.description,
      imageUrl: item.imageUrl,
      isVeg: item.isVeg,
      isAvailable: item.isAvailable,
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(form.price);
    const validation = validateMenuItem({
      name: form.name,
      category: form.category,
      price: numericPrice,
      description: form.description,
    });
    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }

    const payload = {
      name: form.name.trim(),
      category: form.category.trim(),
      price: Math.round(numericPrice),
      description: form.description.trim(),
      imageUrl: form.imageUrl.trim(),
      isVeg: form.isVeg,
      isAvailable: form.isAvailable,
    };

    if (form.id) {
      updateMenuItem({ id: form.id, ...payload });
    } else {
      addMenuItem(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#1E293B] tracking-tight">
            Menu &amp; Inventory
          </h2>
          <p className="text-sm text-slate-500 mt-0.5 tabular-nums">
            {db.menuItems.length} dishes across {db.categories.length} categories
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setShowCategories((prev) => !prev)}
            className="h-10 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-[#1E293B] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FolderPlus className="w-4 h-4 text-slate-600" />
            Categories
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="h-10 px-4 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Menu Item
          </button>
        </div>
      </div>

      {/* Category Manager Panel */}
      {showCategories && (
        <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-[#1E293B]">Manage Categories</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (addCategory(newCategoryName)) setNewCategoryName('');
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="New category name (e.g., Specials, Breakfast)"
              aria-label="New category name"
              className="flex-1 h-10 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
            />
            <button
              type="submit"
              className="h-10 px-4 rounded-lg bg-[#1E293B] text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              Add Category
            </button>
          </form>

          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {db.categories.map((cat) => {
              const count = db.menuItems.filter((item) => item.category === cat).length;
              const isEditing = editingCategory?.oldName === cat;
              return (
                <div key={cat} className="py-2.5 flex items-center justify-between gap-2">
                  {isEditing ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (renameCategory(cat, editingCategory.draft)) {
                          setEditingCategory(null);
                        }
                      }}
                      className="flex-1 flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={editingCategory.draft}
                        onChange={(e) =>
                          setEditingCategory({ oldName: cat, draft: e.target.value })
                        }
                        aria-label={`Rename ${cat}`}
                        className="h-8 px-2.5 rounded border border-slate-300 text-sm flex-1 max-w-xs"
                      />
                      <button
                        type="submit"
                        className="h-8 px-3 rounded bg-[#EA580C] text-white text-xs font-semibold cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCategory(null)}
                        className="h-8 px-2 text-xs text-slate-500 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <div className="text-sm">
                      <span className="font-semibold text-[#1E293B]">{cat}</span>
                      <span className="text-xs text-slate-400 ml-2 tabular-nums">
                        {count} {count === 1 ? 'item' : 'items'}
                      </span>
                    </div>
                  )}

                  {!isEditing && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingCategory({ oldName: cat, draft: cat })}
                        aria-label={`Edit category ${cat}`}
                        className="p-1.5 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCategory(cat)}
                        aria-label={`Delete category ${cat}`}
                        className="p-1.5 rounded hover:bg-red-50 text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Search & Category filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search menu items..."
            aria-label="Search menu management list"
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter menu by category"
          className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
        >
          <option value="ALL">All Categories</option>
          {db.categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Menu Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="text-left px-4 py-3">Item</th>
                <th className="text-left px-4 py-3">Category</th>
                <th className="text-right px-4 py-3">Price</th>
                <th className="text-left px-4 py-3">Stock</th>
                <th className="text-right px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3 min-w-[220px]">
                      <div className="w-12 h-9 rounded-md overflow-hidden shrink-0 bg-slate-100">
                        <FoodVisual item={item} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <VegIndicator isVeg={item.isVeg} />
                          <span className="font-semibold text-[#1E293B] truncate">
                            {item.name}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 truncate max-w-[260px]">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{item.category}</td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-[#1E293B] tabular-nums whitespace-nowrap">
                    {formatINR(item.price)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleMenuItemAvailability(item.id)}
                      className={`h-7 px-2.5 rounded-md text-xs font-semibold border cursor-pointer ${
                        item.isAvailable
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
                      }`}
                    >
                      {item.isAvailable ? 'In Stock' : 'Sold Out'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        aria-label={`Edit ${item.name}`}
                        className="h-8 w-8 rounded-md border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMenuItem(item.id)}
                        aria-label={`Delete ${item.name}`}
                        className="h-8 w-8 rounded-md border border-red-200 hover:bg-red-50 flex items-center justify-center text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Item Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={form.id ? 'Edit menu item' : 'Add menu item'}
        >
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            aria-label="Close modal overlay"
            className="absolute inset-0 bg-slate-950/50 cursor-pointer"
          />
          <form
            onSubmit={handleSubmit}
            className="relative z-10 w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h3 className="text-base font-bold text-[#1E293B]">
                {form.id ? 'Edit Menu Item' : 'Add Menu Item'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div>
                <label htmlFor="menu-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Item Name
                </label>
                <input
                  id="menu-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., Paneer Butter Masala"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
                />
                {formErrors.name && (
                  <p role="alert" className="text-xs text-red-600 mt-1">{formErrors.name}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="menu-category" className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    id="menu-category"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm"
                  >
                    {db.categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  {formErrors.category && (
                    <p role="alert" className="text-xs text-red-600 mt-1">{formErrors.category}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="menu-price" className="block text-xs font-semibold text-slate-700 mb-1">
                    Price (₹)
                  </label>
                  <input
                    id="menu-price"
                    type="number"
                    min="1"
                    step="1"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    placeholder="50"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
                  />
                  {formErrors.price && (
                    <p role="alert" className="text-xs text-red-600 mt-1">{formErrors.price}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="menu-desc" className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  id="menu-desc"
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Short appetizing description..."
                  className="w-full p-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
                />
              </div>

              <div>
                <label htmlFor="menu-image" className="block text-xs font-semibold text-slate-700 mb-1">
                  Image URL <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="menu-image"
                  type="text"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="https://... or leave blank for icon card"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="flex items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isVeg}
                    onChange={(e) => setForm({ ...form, isVeg: e.target.checked })}
                    className="w-4 h-4 accent-[#16A34A]"
                  />
                  Vegetarian
                </label>

                <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isAvailable}
                    onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })}
                    className="w-4 h-4 accent-[#EA580C]"
                  />
                  Available In Stock
                </label>
              </div>
            </div>

            <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-10 px-4 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-10 px-5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-bold cursor-pointer"
              >
                {form.id ? 'Save Changes' : 'Create Item'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
