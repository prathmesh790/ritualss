import React, { useMemo, useState } from 'react';
import { PartnerHeader } from '../components/PartnerHeader';
import { useRituals } from '../store/RitualsContext';
import { Product, RestaurantOrderStatus } from '../types';

const STATUS_BADGE_MAP: Record<RestaurantOrderStatus, string> = {
  'Pending Accept': 'bg-warning-container text-on-warning-container',
  Preparing: 'bg-light-surface-container text-light-primary',
  'Ready for Pickup': 'bg-success-container text-on-success-container',
};

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export function RestaurantManagerPage() {
  const {
    session,
    assignedRestaurant: contextAssignedRestaurant,
    restaurants,
    deliveryStaff,
    restaurantOrders,
    products,
    advanceRestaurantOrder,
    toggleProductStatus,
    addProduct,
    editProduct,
  } = useRituals();

  const assignedRestaurant = useMemo(() => {
    if (contextAssignedRestaurant) return contextAssignedRestaurant;
    const cleanEmail = session.email.toLowerCase();
    return (
      restaurants.find((r) => r.managerEmail.toLowerCase() === cleanEmail) ??
      restaurants[0] ??
      null
    );
  }, [contextAssignedRestaurant, restaurants, session.email]);

  const storeName = assignedRestaurant?.name ?? 'Assigned Restaurant';

  const [activeTab, setActiveTab] = useState<'orders' | 'menu' | 'profile'>('orders');
  const [selectedStaffByOrder, setSelectedStaffByOrder] = useState<Record<string, string>>({});

  // Add Product state
  const [newProdName, setNewProdName] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdImageFile, setNewProdImageFile] = useState<File | undefined>(undefined);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  // Edit Product Modal state (FR-REST-01)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editAvailable, setEditAvailable] = useState(true);
  const [editImageFile, setEditImageFile] = useState<File | undefined>(undefined);
  const [editError, setEditError] = useState<string | null>(null);

  const storeOrders = useMemo(
    () => restaurantOrders.filter((o) => o.store === storeName),
    [restaurantOrders, storeName]
  );

  const storeProducts = useMemo(
    () => products.filter((p) => p.store === storeName),
    [products, storeName]
  );

  const activeDrivers = useMemo(() => deliveryStaff.filter((s) => s.active), [deliveryStaff]);

  const validateImageFile = (
    file: File | undefined,
    onLoaded: (selected: File | undefined) => void,
    onError: (msg: string | null) => void
  ) => {
    onError(null);
    if (!file) {
      onLoaded(undefined);
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      onError('Unsupported file type. Upload a JPG, PNG, or WEBP image only.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      onError('Image exceeds the 2 MB upload limit. Please select a smaller file.');
      return;
    }
    onLoaded(file);
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    const priceNum = Number(newProdPrice);
    if (!newProdName.trim()) {
      setUploadError('Product name is required.');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setUploadError('Price must be a positive INR amount.');
      return;
    }

    const res = await addProduct({
      name: newProdName,
      price: priceNum,
      description: newProdDesc,
      imageFile: newProdImageFile,
    });
    if (!res.ok) {
      setUploadError(res.error || 'Failed to add product.');
      return;
    }
    setUploadSuccess(`Added "${newProdName.trim()}" to ${storeName}.`);
    setNewProdName('');
    setNewProdPrice('');
    setNewProdDesc('');
    setNewProdImageFile(undefined);
    window.setTimeout(() => setUploadSuccess(null), 3000);
    const fileInput = document.getElementById('rest-prod-file') as HTMLInputElement | null;
    if (fileInput) fileInput.value = '';
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setEditName(product.name);
    setEditPrice(String(product.price));
    setEditDesc(product.description);
    setEditAvailable(product.available);
    setEditImageFile(undefined);
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    const priceNum = Number(editPrice);
    if (!editName.trim() || !Number.isFinite(priceNum) || priceNum <= 0) {
      setEditError('Enter a valid product name and positive price.');
      return;
    }
    const res = await editProduct(editingProduct.id, {
      name: editName,
      price: priceNum,
      description: editDesc,
      available: editAvailable,
      imageFile: editImageFile,
    });
    if (!res.ok) {
      setEditError(res.error || 'Could not save changes.');
      return;
    }
    setEditingProduct(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <PartnerHeader
        brandTitle="Rituals · Partner"
        badgeText={storeName}
        email={session.email || 'manager@rituals.local'}
      />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
        {/* Top Bar + Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">{storeName} Operations</h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Process incoming individual and closed group orders, and manage your store catalogue.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-xs bg-light-surface-container p-1 rounded-full border border-light-outline-variant">
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`px-4 py-2 rounded-full font-label text-label-md whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'orders'
                  ? 'bg-light-primary text-light-on-primary shadow-xs'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Incoming Orders ({storeOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('menu')}
              className={`px-4 py-2 rounded-full font-label text-label-md whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'menu'
                  ? 'bg-light-primary text-light-on-primary shadow-xs'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Product Catalogue ({storeProducts.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`px-4 py-2 rounded-full font-label text-label-md whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'profile'
                  ? 'bg-light-primary text-light-on-primary shadow-xs'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Restaurant Profile
            </button>
          </div>
        </div>

        {/* Tab 1: Incoming Orders */}
        {activeTab === 'orders' && (
          <>
            {storeOrders.length === 0 ? (
              <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl text-center">
                <h2 className="font-title text-title-lg text-light-on-surface">No incoming orders right now</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                  New individual checkouts and closed group orders for {storeName} will appear here automatically.
                </p>
              </section>
            ) : (
              <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
                {storeOrders.map((order) => {
                  const chosenStaffId =
                    selectedStaffByOrder[order.id] ?? order.assignedDeliveryBoyId ?? activeDrivers[0]?.id ?? '';
                  const assignedDriver = deliveryStaff.find((s) => s.id === order.assignedDeliveryBoyId);

                  return (
                    <article
                      key={order.id}
                      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
                    >
                      <header className="flex items-start justify-between gap-gutter-sm">
                        <div>
                          <span
                            className={`font-mono text-mono-sm ${
                              order.isGroup ? 'text-light-primary' : 'text-light-on-surface-variant'
                            }`}
                          >
                            {order.label}
                          </span>
                          <h2 className="font-title text-title-lg text-light-on-surface">
                            {order.customerOrHostName}
                          </h2>
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            Meeting point: {order.meetingPoint}
                          </span>
                        </div>

                        <span
                          className={`px-3 py-1 rounded-full font-label text-label-sm whitespace-nowrap shrink-0 ${
                            STATUS_BADGE_MAP[order.status]
                          }`}
                        >
                          {order.status}
                        </span>
                      </header>

                      <ul className="bg-light-surface-container-low rounded-DEFAULT p-gutter-sm flex flex-col gap-gutter-xs font-body text-body-sm text-light-on-surface">
                        {order.items.map((item, idx) => (
                          <li key={`${item.name}-${idx}`}>
                            {item.qty}× {item.name}
                          </li>
                        ))}
                      </ul>

                      {order.status === 'Preparing' && activeDrivers.length > 0 && (
                        <label className="flex flex-col gap-1">
                          <span className="font-label text-label-sm text-light-on-surface-variant">
                            Assign delivery boy on dispatch
                          </span>
                          <select
                            value={chosenStaffId}
                            onChange={(e) =>
                              setSelectedStaffByOrder((prev) => ({ ...prev, [order.id]: e.target.value }))
                            }
                            className="rounded-DEFAULT border border-light-outline-variant px-3 py-1.5 font-body text-body-sm focus:border-light-primary focus:outline-none"
                          >
                            {activeDrivers.map((driver) => (
                              <option key={driver.id} value={driver.id}>
                                {driver.name} ({driver.handle})
                              </option>
                            ))}
                          </select>
                        </label>
                      )}

                      <footer className="flex items-center justify-between pt-gutter-sm border-t border-light-outline-variant gap-gutter-sm">
                        <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                          ₹{order.total.toFixed(2)}
                        </span>

                        {order.status === 'Pending Accept' && (
                          <button
                            type="button"
                            onClick={() => advanceRestaurantOrder(order.id)}
                            className="px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap cursor-pointer"
                          >
                            Accept &amp; Prepare
                          </button>
                        )}

                        {order.status === 'Preparing' && (
                          <button
                            type="button"
                            onClick={() => advanceRestaurantOrder(order.id, chosenStaffId)}
                            className="px-4 py-2 rounded-full bg-success text-on-success font-label text-label-md hover:opacity-90 transition-opacity duration-state-change whitespace-nowrap cursor-pointer"
                          >
                            Mark Ready for Pickup
                          </button>
                        )}

                        {order.status === 'Ready for Pickup' && (
                          <span className="px-4 py-2 rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-sm whitespace-nowrap">
                            {assignedDriver ? `Assigned: ${assignedDriver.name}` : 'Awaiting Delivery Boy'}
                          </span>
                        )}
                      </footer>
                    </article>
                  );
                })}
              </section>
            )}
          </>
        )}

        {/* Tab 2: Product Catalogue CRUD */}
        {activeTab === 'menu' && (
          <section className="flex flex-col gap-gutter-lg">
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <div>
                <h2 className="font-headline text-title-lg text-light-on-surface">Add New Product</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Local upload accepts JPG, PNG, or WEBP up to 2 MB (validated before save).
                </p>
              </div>
              <form onSubmit={handleAddProduct} className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-end">
                <label className="md:col-span-3 flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface">Product name</span>
                  <input
                    type="text"
                    required
                    value={newProdName}
                    onChange={(e) => setNewProdName(e.target.value)}
                    placeholder="e.g., Veg Puff"
                    className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>

                <label className="md:col-span-2 flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface">Price (INR ₹)</span>
                  <input
                    type="number"
                    required
                    min={1}
                    value={newProdPrice}
                    onChange={(e) => setNewProdPrice(e.target.value)}
                    placeholder="35"
                    className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>

                <label className="md:col-span-3 flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface">Short description</span>
                  <input
                    type="text"
                    value={newProdDesc}
                    onChange={(e) => setNewProdDesc(e.target.value)}
                    placeholder="Flaky spiced vegetable puff"
                    className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>

                <label className="md:col-span-2 flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface">Image (≤ 2 MB)</span>
                  <input
                    id="rest-prod-file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) =>
                      validateImageFile(e.target.files?.[0], setNewProdImageFile, setUploadError)
                    }
                    className="text-body-sm text-light-on-surface-variant"
                  />
                </label>

                <button
                  type="submit"
                  className="md:col-span-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container whitespace-nowrap cursor-pointer"
                >
                  Add product
                </button>
              </form>

              {uploadError && (
                <div className="rounded-DEFAULT bg-light-error-container text-light-on-error-container px-3 py-2 font-body text-body-sm">
                  {uploadError}
                </div>
              )}
              {uploadSuccess && (
                <div className="rounded-DEFAULT bg-success-container text-on-success-container px-3 py-2 font-body text-body-sm">
                  {uploadSuccess}
                </div>
              )}
            </div>

            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                      Product
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                      Price
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                      Status
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant font-body text-body-md">
                  {storeProducts.map((product) => (
                    <tr key={product.id}>
                      <td className="px-gutter-md py-gutter-sm">
                        <div className="font-medium text-light-on-surface">{product.name}</div>
                        <div className="text-body-sm text-light-on-surface-variant">{product.description}</div>
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm tabular-nums">
                        ₹{product.price}
                      </td>
                      <td className="px-gutter-md py-gutter-sm">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                            product.available
                              ? 'bg-success-container text-on-success-container'
                              : 'bg-light-error-container text-light-on-error-container'
                          }`}
                        >
                          {product.available ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(product)}
                          className="font-label text-label-sm text-light-primary hover:underline mr-4 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleProductStatus(product)}
                          className="font-label text-label-sm text-light-on-surface-variant hover:text-light-primary hover:underline cursor-pointer"
                        >
                          {product.available ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Tab 3: Restaurant Profile (PRD §12.1) */}
        {activeTab === 'profile' && assignedRestaurant && (
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
            <div className="flex flex-col gap-gutter-sm">
              <h2 className="font-headline text-title-lg text-light-on-surface">Store Identity &amp; Handoff Context</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Restaurant store status and standard delivery fee are governed by Platform Admin.
              </p>
              <dl className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                <div>
                  <dt className="font-label text-label-sm text-light-on-surface-variant">Store name</dt>
                  <dd className="font-title text-title-md text-light-on-surface">{assignedRestaurant.name}</dd>
                </div>
                <div>
                  <dt className="font-label text-label-sm text-light-on-surface-variant">Status</dt>
                  <dd className="font-label text-label-md text-success">
                    {assignedRestaurant.active ? 'Active on Campus' : 'Inactive'}
                  </dd>
                </div>
                <div>
                  <dt className="font-label text-label-sm text-light-on-surface-variant">Meeting context</dt>
                  <dd className="font-body text-body-md text-light-on-surface">{assignedRestaurant.meetingContext}</dd>
                </div>
                <div>
                  <dt className="font-label text-label-sm text-light-on-surface-variant">Standard delivery fee</dt>
                  <dd className="font-mono text-mono-md text-light-primary tabular-nums">
                    ₹{assignedRestaurant.deliveryFee}
                  </dd>
                </div>
              </dl>
            </div>
            <div className="bg-light-surface-container-low rounded-DEFAULT p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">Assigned manager</span>
              <span className="font-mono text-mono-md text-light-on-surface">{assignedRestaurant.managerEmail}</span>
              <span className="font-body text-body-sm text-light-on-surface-variant mt-gutter-xs">
                Notice: Delivery OTP codes are strictly private to the Host and Delivery Boy and are never exposed in
                restaurant order views (`NFR-PRIV-02`).
              </span>
            </div>
          </section>
        )}
      </main>

      {/* Edit Product Modal (FR-REST-01 / FR-REST-02) */}
      {editingProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-product-title"
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-gutter-md"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 id="edit-product-title" className="font-headline text-headline-md text-light-on-surface">
                Edit Product
              </h2>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1 text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Name</span>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-body text-body-md"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Price (INR ₹)</span>
              <input
                type="number"
                required
                min={1}
                value={editPrice}
                onChange={(e) => setEditPrice(e.target.value)}
                className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Description</span>
              <textarea
                rows={2}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="rounded-DEFAULT border border-light-outline-variant px-3 py-2 font-body text-body-sm"
              />
            </label>

            <label className="flex items-center gap-gutter-xs cursor-pointer">
              <input
                type="checkbox"
                checked={editAvailable}
                onChange={(e) => setEditAvailable(e.target.checked)}
              />
              <span className="font-label text-label-sm text-light-on-surface">Available in customer catalogue</span>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Replace image (JPG/PNG/WEBP ≤ 2 MB)</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => validateImageFile(e.target.files?.[0], setEditImageFile, setEditError)}
                className="text-body-sm text-light-on-surface-variant"
              />
            </label>

            {editError && (
              <div className="rounded-DEFAULT bg-light-error-container text-light-on-error-container px-3 py-2 font-body text-body-sm">
                {editError}
              </div>
            )}

            <div className="flex justify-end gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="px-4 py-2 rounded-full border border-light-outline-variant font-label text-label-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container cursor-pointer"
              >
                Save changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
