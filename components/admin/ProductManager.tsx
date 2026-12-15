"use client";

import React, { useMemo, useState } from "react";
import {
  Camera,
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

  // State edit varian yang sedang dibuka
  const [editingId, setEditingId] = useState<number | string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editImageUrl, setEditImageUrl] = useState("");
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // State aksi per baris (toggle aktif/nonaktif atau hapus)
  const [busyId, setBusyId] = useState<number | string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const newPreviewUrl = useMemo(() => {
    if (newImageFile) return URL.createObjectURL(newImageFile);
    return newImageUrl.trim();
  }, [newImageFile, newImageUrl]);

  const openAddModal = () => {
    setFeedback(null);
    setNewName("");
    setNewPrice("");
    setNewImageUrl("");
    setNewImageFile(null);
    setAddModalOpen(true);
  };

  const closeAddModal = () => {
    if (creating) return;
    setAddModalOpen(false);
    setNewName("");
    setNewPrice("");
    setNewImageUrl("");
    setNewImageFile(null);
  };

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

  const startEditing = (item: EditableProduct) => {
    setFeedback(null);
    setEditingId(item.id);
    setEditName(item.name);
    setEditPrice(String(item.price));
    setEditImageUrl(item.image_url || "");
    setEditImageFile(null);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditName("");
    setEditPrice("");
    setEditImageUrl("");
    setEditImageFile(null);
  };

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

        {/* Notifikasi status */}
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

        {/* Daftar seluruh varian */}
        <div className="divide-y divide-slate-100">
          {products.length === 0 ? (
            <div className="py-10 text-center text-xs sm:text-sm text-slate-400">
              Belum ada varian Es WatMel terdaftar.
            </div>
          ) : (
            (products as EditableProduct[]).map((item) => {
              const isEditing = editingId === item.id;
              const isBusy = busyId === item.id;
              const previewSrc = isEditing
                ? editImageFile
                  ? URL.createObjectURL(editImageFile)
                  : editImageUrl || item.image_url || ""
                : item.image_url || "";

              return (
                <div
                  key={item.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  {/* Foto + Nama & Harga */}
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                    <div className="w-14 h-14 rounded-xl border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                      {previewSrc ? (
                        <img
                          src={previewSrc}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <CupSoda className="w-5 h-5 text-slate-400" />
                      )}
                    </div>

                    {isEditing ? (
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="Nama varian"
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-rose-500"
                        />
                        <input
                          type="number"
                          min={0}
                          step="500"
                          value={editPrice}
                          onChange={(e) => setEditPrice(e.target.value)}
                          placeholder="Harga (Rp)"
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-rose-500"
                        />
                        <div className="flex items-center gap-1.5">
                          <label
                            title="Ganti foto"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-xs text-slate-700 cursor-pointer shrink-0"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>Foto</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0] || null;
                                setEditImageFile(file);
                              }}
                            />
                          </label>
                          <input
                            type="url"
                            value={editImageUrl}
                            onChange={(e) => setEditImageUrl(e.target.value)}
                            placeholder="URL foto"
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:border-rose-500"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {item.name}
                        </p>
                        <p className="text-xs font-medium text-slate-500 mt-0.5 tabular-nums">
                          {formatRupiah(Number(item.price) || 0)}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Tombol aksi: Status Aktif/Nonaktif, Edit, Hapus */}
                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          disabled={savingEdit}
                          onClick={() => handleSaveEdit(item)}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
                        >
                          {savingEdit ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          <span>Simpan</span>
                        </button>
                        <button
                          type="button"
                          disabled={savingEdit}
                          onClick={cancelEditing}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Batal</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleActive(item)}
                          className={`rounded-full px-3.5 py-1 text-xs font-semibold transition cursor-pointer ${
                            item.is_active
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                              : "bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200"
                          }`}
                        >
                          {item.is_active ? "Aktif" : "Nonaktif"}
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => startEditing(item)}
                          aria-label={`Edit ${item.name}`}
                          className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDeleteProduct(item)}
                          aria-label={`Hapus ${item.name}`}
                          className="p-2 rounded-xl border border-rose-200/80 text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Popup Modal Form Tambah Varian */}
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
              {/* Pratinjau foto + upload file */}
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