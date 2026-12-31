import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import EmptyState from '../../components/ui/EmptyState'
import FullPageSpinner from '../../components/ui/FullPageSpinner'
import { Input, Select, Textarea } from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Pagination from '../../components/ui/Pagination'
import Table from '../../components/ui/Table'
import { apiErrorMessage } from '../../services/api'
import { categoryService } from '../../services/categoryService'
import { productService } from '../../services/productService'
import { formatCurrency } from '../../utils/format'
import { PRODUCT_LANGUAGES, PRODUCT_TYPES } from '../../config/site'
import { toForm } from '../../services/studyService'
import { unwrapPaginated } from '../../utils/pagination'

const HAS_FILE = (type) => !['', 'test_series', 'bundle'].includes(type)

const emptyForm = {
  name: '',
  category_id: '',
  short_description: '',
  description: '',
  price: '',
  currency: 'INR',
  status: 'active',
  thumbnail: null,
  product_file: null,
  downloadable: true,
  type: 'pdf_notes',
  subject: '',
  topic: '',
  language: 'en',
  author_name: '',
  original_price: '',
  access_days: '',
  preview_pages: 0,
  featured: false,
  tags: '',
  seo_title: '',
  seo_description: '',
  bundle_product_ids: [],
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState(null)
  const [meta, setMeta] = useState(null)
  const [page, setPage] = useState(1)
  const [categories, setCategories] = useState([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [choices, setChoices] = useState([])

  useEffect(() => {
    categoryService.list({ per_page: 100 }).then((res) => setCategories(unwrapPaginated(res).items))
  }, [])

  const load = () =>
    productService
      .list({
        manage: 1,
        page,
        per_page: 10,
        search: search || undefined,
        status: statusFilter || undefined,
        category_id: categoryFilter || undefined,
      })
      .then((res) => {
        const { items, meta } = unwrapPaginated(res)
        setProducts(items)
        setMeta(meta)
      })

  useEffect(() => {
    load()
  }, [page, statusFilter, categoryFilter])

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  useEffect(() => {
    if (modalOpen && form.type === 'bundle' && !choices.length) productService.list({ manage: 1, per_page: 100 }).then((res) => setChoices(unwrapPaginated(res).items))
  }, [modalOpen, form.type, choices.length])

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm)
    setModalOpen(true)
  }

  const openEdit = (product) => {
    setEditing(product)
    setForm({
      name: product.name,
      category_id: product.category?.id || '',
      short_description: product.short_description || '',
      description: product.description || '',
      price: product.price,
      currency: product.currency === 'USD' ? 'USD' : 'INR',
      status: product.status,
      thumbnail: null,
      product_file: null,
      downloadable: product.downloadable !== false,
      type: product.type || '',
      subject: product.subject || '',
      topic: product.topic || '',
      language: product.language,
      author_name: product.author_name || '',
      original_price: product.original_price ?? '',
      access_days: product.access_days ?? '',
      preview_pages: product.preview_pages,
      featured: product.featured,
      tags: product.tags.join(', '),
      seo_title: product.seo_title || '',
      seo_description: product.seo_description || '',
      bundle_product_ids: product.includes?.map((p) => p.id) ?? [],
    })
    setModalOpen(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const { thumbnail, product_file, tags, ...fields } = form
      const payload = toForm({
        ...fields,
        thumbnail,
        product_file: HAS_FILE(form.type) ? product_file : null,
        tags: tags.split(',').map((x) => x.trim()).filter(Boolean),
        bundle_product_ids: form.type === 'bundle' ? form.bundle_product_ids : [],
      })
      // An empty list sends no field at all, so say "none" outright when clearing one.
      if (editing && !tags.trim()) payload.append('tags', '')
      if (editing && (form.type !== 'bundle' || !form.bundle_product_ids.length)) payload.append('bundle_product_ids', '')

      if (editing) {
        await productService.update(editing.id, payload)
        toast.success('Product updated successfully')
      } else {
        await productService.create(payload)
        toast.success('Product created successfully')
      }
      setModalOpen(false)
      load()
    } catch (error) {
      toast.error(apiErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (product) => {
    try {
      await productService.toggleStatus(product.id)
      load()
    } catch (error) {
      toast.error(apiErrorMessage(error))
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await productService.remove(deleteTarget.id)
      toast.success('Product deleted successfully')
      setDeleteTarget(null)
      load()
    } catch (error) {
      toast.error(apiErrorMessage(error))
    } finally {
      setDeleting(false)
    }
  }

  if (!products) return <FullPageSpinner />

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Products</h1>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" /> Add Product
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <form
          className="relative flex-1"
          onSubmit={(e) => {
            e.preventDefault()
            setPage(1)
            load()
          }}
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
        </form>
        <Select value={categoryFilter} onChange={(e) => { setPage(1); setCategoryFilter(e.target.value) }} className="sm:w-48">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Select>
        <Select value={statusFilter} onChange={(e) => { setPage(1); setStatusFilter(e.target.value) }} className="sm:w-40">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        {products.length === 0 ? (
          <EmptyState title="No products found" action={<Button onClick={openCreate}>Add your first product</Button>} />
        ) : (
          <>
            <Table columns={['Product', 'Category', 'Price', 'Sales', 'Status', '']}>
              {products.map((product) => (
                <tr key={product.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {product.thumbnail_url ? (
                        <img src={product.thumbnail_url} alt="" className="h-10 w-10 rounded-lg object-cover" />
                      ) : (
                        <div className="h-10 w-10 rounded-lg bg-slate-100" />
                      )}
                      <p className="font-medium text-slate-900">{product.name}</p>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{[product.category?.name, PRODUCT_TYPES[product.type]].filter(Boolean).join(' · ')}</td>
                  <td className="px-4 py-3 text-slate-700">{formatCurrency(product.price, product.currency)}</td>
                  <td className="px-4 py-3 text-slate-700">{product.sales_count ?? 0}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => handleToggle(product)}>
                      <Badge status={product.status} />
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <button aria-label={`Edit ${product.name}`} onClick={() => openEdit(product)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button aria-label={`Delete ${product.name}`} onClick={() => setDeleteTarget(product)} className="rounded p-1.5 text-red-500 hover:bg-red-50">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
            <Pagination meta={meta} onPageChange={setPage} />
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Product' : 'Add Product'}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" form="product" loading={saving}>{editing ? 'Save changes' : 'Create product'}</Button>
          </>
        }
      >
        <form id="product" className="space-y-4" onSubmit={handleSubmit}>
          <Input label="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />

          <Select label="Category" required value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
            <option value="">Select a category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>

          <Textarea
            label="Short Description"
            rows={2}
            value={form.short_description}
            onChange={(e) => setForm({ ...form, short_description: e.target.value })}
          />
          <Textarea
            label="Description"
            rows={4}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Price"
              type="number"
              step="0.01"
              min="0"
              required
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
            <Select
              label="Currency"
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
            >
              <option value="INR">₹ INR (Indian Rupee)</option>
              <option value="USD">$ USD (US Dollar)</option>
            </Select>
          </div>

          <Select label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>

          <Input
            label={editing ? 'Product photo (leave blank to keep current)' : 'Product photo'}
            type="file"
            accept="image/*"
            onChange={(e) => setForm({ ...form, thumbnail: e.target.files[0] })}
          />
          <p className="-mt-2 text-xs text-slate-500">Large photos are resized and compressed automatically.</p>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Type" value={form.type} onChange={set('type')}>
              {Object.entries(PRODUCT_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              {editing && !editing.type && <option value="">Shipped product</option>}
            </Select>
            <Select label="Language" value={form.language} onChange={set('language')}>
              {Object.entries(PRODUCT_LANGUAGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
            <Input label="Subject" maxLength={120} value={form.subject} onChange={set('subject')} />
            <Input label="Topic" maxLength={160} value={form.topic} onChange={set('topic')} />
            <Input label="Author" maxLength={160} value={form.author_name} onChange={set('author_name')} />
            <Input label="Price before discount" type="number" min="0" step="0.01" placeholder="Leave empty for no discount" value={form.original_price} onChange={set('original_price')} />
            <Input label="Days of access" type="number" min="1" max="3650" placeholder="No limit" value={form.access_days} onChange={set('access_days')} />
            <Input label="Tags, separated by commas" value={form.tags} onChange={set('tags')} />
          </div>

          {HAS_FILE(form.type) && (
            <>
              <Input
                label={editing?.has_file ? 'File (leave empty to keep the current one)' : 'File (PDF, EPUB, ZIP, MP3, M4A or MP4, up to 100 MB)'}
                type="file"
                accept=".pdf,.epub,.zip,.mp3,.m4a,.mp4"
                required={!editing?.has_file}
                onChange={(e) => setForm({ ...form, product_file: e.target.files[0] })}
              />
              <p className="-mt-2 text-sm text-slate-500">Upload only material you wrote or are licensed to sell.</p>
              <Input label="Free preview pages (PDF)" type="number" min="0" max="20" value={form.preview_pages} onChange={set('preview_pages')} />
              <Check label="Buyers may download it" checked={form.downloadable} onChange={(downloadable) => setForm({ ...form, downloadable })} />
            </>
          )}
          {form.type === 'bundle' && (
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium text-slate-700">What is in the pack</legend>
              <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-3">
                {choices.filter((p) => p.id !== editing?.id && p.type !== 'bundle').map((p) => (
                  <Check key={p.id} label={p.name} checked={form.bundle_product_ids.includes(p.id)} onChange={(on) => setForm({ ...form, bundle_product_ids: on ? [...form.bundle_product_ids, p.id] : form.bundle_product_ids.filter((x) => x !== p.id) })} />
                ))}
              </div>
            </fieldset>
          )}
          {form.type === 'test_series' && <p className="text-slate-500">Save this, then open Tests and choose “Buyers of {form.name || 'this product'}” on each test.</p>}
          <Check label="Show on the home page" checked={form.featured} onChange={(featured) => setForm({ ...form, featured })} />
          <Input label="Search engine title (optional)" maxLength={255} value={form.seo_title} onChange={set('seo_title')} />
          <Input label="Search engine description (optional)" maxLength={500} value={form.seo_description} onChange={set('seo_description')} />
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Product"
        message={`Delete "${deleteTarget?.name}"? This cannot be undone.`}
        confirmLabel="Delete"
        danger
        loading={deleting}
      />
    </div>
  )
}

function Check({ label, checked, onChange }) {
  return (
    <label className="flex items-center gap-2 text-slate-700">
      <input type="checkbox" className="h-4 w-4 accent-[#0b6b4c]" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  )
}
