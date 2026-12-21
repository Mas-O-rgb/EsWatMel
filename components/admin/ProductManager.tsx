"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  CupSoda,
  Edit3,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { formatRupiah } from "@/lib/formatters";
import { Product } from "@/lib/types";

interface ProductManagerProps {
  products: Product[];
  onRefresh: () => Promise<void> | void;
}

type EditableProduct = Product & {
  image_url?: string | null;
};

const STORAGE_BUCKET = "product-images";

// Mengunggah file foto varian ke Supabase Storage dan mengembalikan URL publiknya
async function uploadProductImage(file: File): Promise<string> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const filePath = `variants/${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(filePath);
  return data.publicUrl;
}

export default function ProductManager({
  products,
  onRefresh,
}: ProductManagerProps) {
  // State popup form tambah varian baru
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newImageUrl, setNewImageUrl] = useState("");
  const [newImageFile, setNewImageFile] = useState<File | null>(null);
  const [creating, setCreating] = useState(false);

  // State edit varian yang sedang dibuka di dalam kartu grid
  const [editingId, setEditingId] = useState<number | string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editImageUrl, setEditImageUrl] = useState("");
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // State aksi per kartu (toggle aktif/nonaktif atau hapus) dan pesan umpan balik
  const [busyId, setBusyId] = useState<number | string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Membuat & membersihkan object URL untuk pratinjau foto saat menambah varian
  const newFileObjectUrl = useMemo(() => {
    if (!newImageFile) return "";
    return URL.createObjectURL(newImageFile);
  }, [newImageFile]);

  useEffect(() => {
    return () => {
      if (newFileObjectUrl) URL.revokeObjectURL(newFileObjectUrl);
    };
  }, [newFileObjectUrl]);

  const newPreviewUrl = newFileObjectUrl || newImageUrl.trim();

  // Membuat & membersihkan object URL untuk pratinjau foto saat mengedit varian
  const editFileObjectUrl = useMemo(() => {
    if (!editImageFile) return "";
    return URL.createObjectURL(editImageFile);
  }, [editImageFile]);

  useEffect(() => {
    return () => {
      if (editFileObjectUrl) URL.revokeObjectURL(editFileObjectUrl);
    };
  }, [editFileObjectUrl]);

  // Membuka modal tambah varian dan mereset seluruh input
  const openAddModal = () => {
    setFeedback(null);
    setNewName("");
    setNewPrice("");
    setNewImageUrl("");
    setNewImageFile(null);
    setAddModalOpen(true);
  };

  // Menutup modal tambah varian selama tidak sedang proses simpan
  const closeAddModal = () => {
    if (creating) return;
    setAddModalOpen(false);
    setNewName("");
    setNewPrice("");
    setNewImageUrl("");
    setNewImageFile(null);
  };

  // Menyimpan varian baru ke tabel `products` (dengan fallback bila kolom `image_url` belum ada)
  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const trimmedName = newName.trim();
    const numericPrice = Number(newPrice);

    if (!trimmedName) {
      setFeedback({ type: "error", message: "Nama varian wajib diisi." });
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setFeedback({ type: "error", message: "Harga varian harus lebih dari Rp 0." });
      return;
    }

    setCreating(true);
    try {
      let finalImageUrl: string | null = newImageUrl.trim() || null;
      if (newImageFile) {
        finalImageUrl = await uploadProductImage(newImageFile);
      }

      const payloadWithImage = {
        name: trimmedName,
        price: numericPrice,
        is_active: true,
        image_url: finalImageUrl,
      };

      const { error } = await supabase.from("products").insert(payloadWithImage);

      if (error && error.message.toLowerCase().includes("image_url")) {
        const { error: fallbackError } = await supabase.from("products").insert({
          name: trimmedName,
          price: numericPrice,
          is_active: true,
        });
        if (fallbackError) throw new Error(fallbackError.message);
      } else if (error) {
        throw new Error(error.message);
      }

      setNewName("");
      setNewPrice("");
      setNewImageUrl("");
      setNewImageFile(null);
      setAddModalOpen(false);
      setFeedback({
        type: "success",
        message: `Varian "${trimmedName}" berhasil ditambahkan.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal menambah varian.",
      });
    } finally {
      setCreating(false);
    }
  };

  // Mengaktifkan mode edit inline pada kartu varian yang dipilih
  const startEditing = (item: EditableProduct) => {
    setFeedback(null);
    setEditingId(item.id);
    setEditName(item.name);
    setEditPrice(String(item.price));
    setEditImageUrl(item.image_url || "");
    setEditImageFile(null);
  };

  // Membatalkan mode edit inline dan mereset state edit
  const cancelEditing = () => {
    setEditingId(null);
    setEditName("");
    setEditPrice("");
    setEditImageUrl("");
    setEditImageFile(null);
  };

  // Menyimpan perubahan nama, harga, dan foto varian ke Supabase
  const handleSaveEdit = async (item: EditableProduct) => {
    setFeedback(null);
    const trimmedName = editName.trim();
    const numericPrice = Number(editPrice);

    if (!trimmedName) {
      setFeedback({ type: "error", message: "Nama varian tidak boleh kosong." });
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setFeedback({ type: "error", message: "Harga varian harus lebih dari Rp 0." });
      return;
    }

    setSavingEdit(true);
    try {
      let finalImageUrl: string | null = editImageUrl.trim() || null;
      if (editImageFile) {
        finalImageUrl = await uploadProductImage(editImageFile);
      }

      const { error } = await supabase
        .from("products")
        .update({
          name: trimmedName,
          price: numericPrice,
          image_url: finalImageUrl,
        })
        .eq("id", item.id);

      if (error && error.message.toLowerCase().includes("image_url")) {
        const { error: fallbackError } = await supabase
          .from("products")
          .update({
            name: trimmedName,
            price: numericPrice,
          })
          .eq("id", item.id);
        if (fallbackError) throw new Error(fallbackError.message);
      } else if (error) {
        throw new Error(error.message);
      }

      cancelEditing();
      setFeedback({
        type: "success",
        message: `Perubahan pada "${trimmedName}" tersimpan.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Gagal menyimpan perubahan varian.",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  // Mengubah status aktif / nonaktif varian
  const handleToggleActive = async (item: EditableProduct) => {
    setFeedback(null);
    setBusyId(item.id);
    try {
      const { error } = await supabase
        .from("products")
        .update({ is_active: !item.is_active })
        .eq("id", item.id);

      if (error) throw new Error(error.message);
      setFeedback({
        type: "success",
        message: `Status "${item.name}" diubah menjadi ${
          !item.is_active ? "Aktif" : "Nonaktif"
        }.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Gagal mengubah status varian.",
      });
    } finally {
      setBusyId(null);
    }
  };

  // Menghapus varian dari katalog
  const handleDeleteProduct = async (item: EditableProduct) => {
    setFeedback(null);
    setBusyId(item.id);
    try {
      const { error } = await supabase.from("products").delete().eq("id", item.id);
      if (error) throw new Error(error.message);
      setFeedback({
        type: "success",
        message: `Varian "${item.name}" telah dihapus.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Gagal menghapus varian (pastikan tidak terikat data transaksi).",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 sm:p-6 space-y-6">
        {/* Header kartu + tombol pemicu popup Tambah Varian */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <CupSoda className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                Pengaturan Varian Es WatMel
              </h2>
              <p className="text-xs text-slate-500">
                Atur nama, harga, foto, status aktif, dan daftar varian yang tampil di halaman kasir.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold px-4 py-2.5 text-xs sm:text-sm transition cursor-pointer shadow-2xs shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Varian</span>
          </button>
        </div>

        {/* Notifikasi status sukses / gagal */}
        {feedback && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-medium border ${
              feedback.type === "success"
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-rose-50 text-rose-700 border-rose-200"
            }`}
          >
            {feedback.message}
          </div>
        )}

        {/* Grid responsif seluruh varian */}
        {products.length === 0 ? (
          <div className="py-10 text-center text-xs sm:text-sm text-slate-400">
            Belum ada varian Es WatMel terdaftar.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(products as EditableProduct[]).map((item) => {
              const isEditing = editingId === item.id;
              const isBusy = busyId === item.id;
              const previewSrc = isEditing
                ? editFileObjectUrl || editImageUrl || item.image_url || ""
                : item.image_url || "";

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition hover:border-slate-300 space-y-4"
                >
                  {/* Bagian atas kartu: thumbnail + informasi varian atau form edit inline */}
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-16 h-16 rounded-xl border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                      {previewSrc ? (
                        <img
                          src={previewSrc}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <CupSoda className="w-6 h-6 text-slate-400" />
                      )}
                    </div>

                    {isEditing ? (
                      <div className="min-w-0 flex-1 space-y-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="Nama varian"
                          className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-rose-500"
                        />
                        <input
                          type="number"
                          min={0}
                          step="500"
                          value={editPrice}
                          onChange={(e) => setEditPrice(e.target.value)}
                          placeholder="Harga (Rp)"
                          className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-800 tabular-nums focus:outline-none focus:border-rose-500"
                        />
                        <input
                          type="url"
                          value={editImageUrl}
                          onChange={(e) => setEditImageUrl(e.target.value)}
                          placeholder="URL foto (opsional)"
                          className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] text-slate-700 focus:outline-none focus:border-rose-500"
                        />
                        <label className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 cursor-pointer hover:bg-slate-100">
                          <ImagePlus className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                          <span className="truncate">
                            {editImageFile ? editImageFile.name : "Ganti foto"}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              setEditImageFile(e.target.files?.[0] || null)
                            }
                          />
                        </label>
                      </div>
                    ) : (
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-bold text-slate-900 truncate">
                          {item.name}
                        </h3>
                        <p className="text-xs font-semibold text-slate-500 mt-0.5 tabular-nums">
                          {formatRupiah(Number(item.price) || 0)}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Bagian bawah kartu: status aktif/nonaktif serta tombol edit & hapus yang ramah sentuh */}
<div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
  {isEditing ? (
    <div className="flex w-full flex-wrap items-center justify-end gap-2">
      <button
        type="button"
        disabled={savingEdit}
        onClick={cancelEditing}
        className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer touch-manipulation"
      >
        <X className="h-4 w-4" />
        <span>Batal</span>
      </button>
      <button
        type="button"
        disabled={savingEdit}
        onClick={() => handleSaveEdit(item)}
        className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60 cursor-pointer touch-manipulation"
      >
        {savingEdit ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Check className="h-4 w-4" />
        )}
        <span>Simpan</span>
      </button>
    </div>
  ) : (
    <>
      <button
        type="button"
        disabled={isBusy}
        onClick={() => handleToggleActive(item)}
        aria-pressed={Boolean(item.is_active)}
        className={`inline-flex min-h-10 items-center justify-center rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer touch-manipulation ${
          item.is_active
            ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
            : "border border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200"
        }`}
      >
        {item.is_active ? "Aktif" : "Nonaktif"}
      </button>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => startEditing(item)}
          aria-label={`Edit ${item.name}`}
          className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 cursor-pointer touch-manipulation"
        >
          <Edit3 className="h-4 w-4" />
          <span>Edit</span>
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => handleDeleteProduct(item)}
          aria-label={`Hapus ${item.name}`}
          className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/60 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100/80 cursor-pointer touch-manipulation"
        >
          <Trash2 className="h-4 w-4" />
          <span>Hapus</span>
        </button>
      </div>
    </>
  )}
</div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Popup modal form tambah varian */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-2xs p-4"
          onClick={closeAddModal}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Tambah Varian Es WatMel
                </h3>
                <p className="text-xs text-slate-500">
                  Isi detail varian dan foto, lalu simpan ke katalog.
                </p>
              </div>
              <button
                type="button"
                onClick={closeAddModal}
                disabled={creating}
                aria-label="Tutup popup tambah varian"
                className="p-1.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="space-y-4">
              {/* Pratinjau foto + unggah file */}
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                  {newPreviewUrl ? (
                    <img
                      src={newPreviewUrl}
                      alt="Pratinjau foto varian"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <CupSoda className="w-6 h-6 text-slate-400" />
                  )}
                </div>

                <label className="flex-1 inline-flex items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/80 hover:bg-slate-100/80 px-3.5 py-2.5 text-xs text-slate-600 cursor-pointer transition min-w-0">
                  <ImagePlus className="w-4 h-4 text-rose-600 shrink-0" />
                  <span className="truncate">
                    {newImageFile
                      ? newImageFile.name
                      : "Pilih foto varian (JPG/PNG/WebP)..."}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setNewImageFile(file);
                    }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Nama Varian
                  </label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="misal: Es WatMel Original"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Harga (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="500"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="10000"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  URL Foto (Opsional)
                </label>
                <input
                  type="url"
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  placeholder="https://... (dipakai jika tidak upload file)"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeAddModal}
                  disabled={creating}
                  className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold px-4 py-2 text-xs sm:text-sm transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-bold px-4 py-2 text-xs sm:text-sm transition cursor-pointer"
                >
                  {creating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                  <span>Simpan Varian</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}