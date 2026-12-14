/**
 * Katalog layanan yang dipesan dengan saldo lalu diproses manual oleh admin.
 * Dipakai client (tampilan) DAN server (/api/services mengambil harga dari sini),
 * jadi harga yang dikirim browser tidak pernah dipercaya.
 *
 * ⚠️ Harga & spesifikasi di bawah adalah contoh awal — sesuaikan sebelum dipromosikan.
 */

export type ServiceProduct = {
  id: string;
  name: string;
  /** harga per bulan (Rupiah) */
  price: number;
  specs: string[];
  popular?: boolean;
};

export type ServiceField = {
  key: string;
  label: string;
  placeholder?: string;
  /** bila ada → dropdown */
  options?: string[];
  required?: boolean;
};

export type ServiceCategory = {
  slug: string;
  title: string;
  tagline: string;
  /** label untuk nama layanan yang diisi pelanggan */
  labelName: string;
  labelPlaceholder: string;
  fields: ServiceField[];
  products: ServiceProduct[];
};

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  {
    slug: "vps-nat",
    title: "VPS NAT",
    tagline: "VPS hemat dengan IP publik bersama dan port forwarding. Cocok untuk bot, VPN, dan belajar Linux.",
    labelName: "Nama server",
    labelPlaceholder: "mis. bot-telegram",
    fields: [
      {
        key: "os",
        label: "Sistem operasi",
        options: ["Ubuntu 24.04", "Debian 12", "AlmaLinux 9"],
        required: true,
      },
    ],
    products: [
      { id: "nat-mini", name: "NAT Mini", price: 50_000, specs: ["1 vCPU", "512 MB RAM", "10 GB NVMe", "20 port forward"] },
      { id: "nat-pro", name: "NAT Pro", price: 90_000, popular: true, specs: ["1 vCPU", "1 GB RAM", "20 GB NVMe", "20 port forward"] },
      { id: "nat-max", name: "NAT Max", price: 150_000, specs: ["2 vCPU", "2 GB RAM", "30 GB NVMe", "30 port forward"] },
    ],
  },
  {
    slug: "pods",
    title: "Pods",
    tagline: "Kontainer aplikasi siap pakai. Kirim image Docker Anda, kami jalankan dan beri domain.",
    labelName: "Nama pod",
    labelPlaceholder: "mis. api-toko",
    fields: [
      { key: "image", label: "Docker image", placeholder: "mis. ghcr.io/akun/app:latest", required: true },
      { key: "port", label: "Port aplikasi", placeholder: "mis. 3000" },
    ],
    products: [
      { id: "pod-s", name: "Pod Kecil", price: 40_000, specs: ["0,5 vCPU", "512 MB RAM", "5 GB volume", "Subdomain + SSL"] },
      { id: "pod-m", name: "Pod Sedang", price: 75_000, popular: true, specs: ["1 vCPU", "1 GB RAM", "10 GB volume", "Subdomain + SSL"] },
      { id: "pod-l", name: "Pod Besar", price: 140_000, specs: ["2 vCPU", "2 GB RAM", "20 GB volume", "Subdomain + SSL"] },
    ],
  },
  {
    slug: "services",
    title: "Layanan App",
    tagline: "Deploy aplikasi dari repositori Git. Kami siapkan build, domain, dan SSL.",
    labelName: "Nama aplikasi",
    labelPlaceholder: "mis. website-company",
    fields: [
      { key: "repo", label: "URL repositori Git", placeholder: "https://github.com/akun/repo", required: true },
      { key: "stack", label: "Jenis aplikasi", options: ["Node.js / Next.js", "PHP / Laravel", "Python", "Situs statis", "Lainnya"], required: true },
      { key: "domain", label: "Domain (opsional)", placeholder: "mis. app.domainanda.com" },
    ],
    products: [
      { id: "app-starter", name: "Starter", price: 50_000, specs: ["0,5 vCPU", "512 MB RAM", "1 aplikasi", "Deploy ulang dari Git"] },
      { id: "app-growth", name: "Growth", price: 120_000, popular: true, specs: ["1 vCPU", "2 GB RAM", "1 aplikasi + worker", "Deploy ulang dari Git"] },
      { id: "app-business", name: "Business", price: 250_000, specs: ["2 vCPU", "4 GB RAM", "Hingga 3 aplikasi", "Backup harian"] },
    ],
  },
  {
    slug: "database",
    title: "Database",
    tagline: "Database terkelola dengan backup harian. Tinggal sambungkan dari aplikasi Anda.",
    labelName: "Nama database",
    labelPlaceholder: "mis. db_toko",
    fields: [
      { key: "engine", label: "Mesin database", options: ["MySQL 8", "PostgreSQL 16"], required: true },
    ],
    products: [
      { id: "db-1", name: "DB Mini", price: 75_000, specs: ["1 GB penyimpanan", "50 koneksi", "Backup harian"] },
      { id: "db-5", name: "DB Pro", price: 150_000, popular: true, specs: ["5 GB penyimpanan", "150 koneksi", "Backup harian"] },
      { id: "db-20", name: "DB Max", price: 350_000, specs: ["20 GB penyimpanan", "500 koneksi", "Backup harian"] },
    ],
  },
  {
    slug: "storage",
    title: "Storage",
    tagline: "Object storage kompatibel S3 untuk file, gambar, dan backup.",
    labelName: "Nama bucket",
    labelPlaceholder: "mis. aset-toko",
    fields: [],
    products: [
      { id: "st-50", name: "Storage 50 GB", price: 35_000, specs: ["50 GB", "API S3", "Akses publik / privat"] },
      { id: "st-250", name: "Storage 250 GB", price: 120_000, popular: true, specs: ["250 GB", "API S3", "Akses publik / privat"] },
      { id: "st-1t", name: "Storage 1 TB", price: 350_000, specs: ["1 TB", "API S3", "Akses publik / privat"] },
    ],
  },
  {
    slug: "email",
    title: "Email",
    tagline: "Email bisnis dengan domain sendiri, lengkap dengan webmail dan IMAP/SMTP.",
    labelName: "Domain email",
    labelPlaceholder: "mis. perusahaananda.com",
    fields: [],
    products: [
      { id: "mail-5", name: "Email 5 Akun", price: 30_000, specs: ["5 akun", "5 GB per akun", "Webmail + IMAP/SMTP"] },
      { id: "mail-20", name: "Email 20 Akun", price: 90_000, popular: true, specs: ["20 akun", "10 GB per akun", "Webmail + IMAP/SMTP"] },
      { id: "mail-50", name: "Email 50 Akun", price: 180_000, specs: ["50 akun", "10 GB per akun", "Webmail + IMAP/SMTP"] },
    ],
  },
];

export function findServiceCategory(slug: string): ServiceCategory | undefined {
  return SERVICE_CATEGORIES.find((c) => c.slug === slug);
}

export function findServiceProduct(
  category: string,
  productId: string,
): { category: ServiceCategory; product: ServiceProduct } | undefined {
  const c = findServiceCategory(category);
  const p = c?.products.find((x) => x.id === productId);
  return c && p ? { category: c, product: p } : undefined;
}
