/**
 * Utility for exporting data to CSV format and triggering download in the browser.
 */

export interface CSVExportRow {
  namaGuru: string;
  email: string;
  tanggal: string;
  jamMasuk: string;
  jamKeluar: string;
  status: string;
  wajah: string;
  lokasi: string;
  catatanAdmin: string;
}

export function exportToCSV(filename: string, data: CSVExportRow[]): void {
  // Define header titles
  const headers = [
    "Nama Guru",
    "Email",
    "Tanggal",
    "Jam Masuk",
    "Jam Keluar",
    "Status",
    "Verifikasi Wajah",
    "Verifikasi Lokasi",
    "Catatan Admin"
  ];

  // Map data to array of strings, escaping quotes
  const rows = data.map(item => {
    return [
      escapeCSVValue(item.namaGuru),
      escapeCSVValue(item.email),
      escapeCSVValue(item.tanggal),
      escapeCSVValue(item.jamMasuk),
      escapeCSVValue(item.jamKeluar),
      escapeCSVValue(item.status),
      escapeCSVValue(item.wajah),
      escapeCSVValue(item.lokasi),
      escapeCSVValue(item.catatanAdmin)
    ];
  });

  // Combine headers and rows
  const csvContent = [headers, ...rows]
    .map(e => e.join(","))
    .join("\n");

  // Create downloadable Blob
  const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvContent], { // Add BOM for Excel UTF-8 compliance
    type: "text/csv;charset=utf-8;"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `${filename}.csv`);
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Escapes values containing commas, double quotes, or newlines for valid CSV encoding.
 */
function escapeCSVValue(val: string | null | undefined): string {
  if (val === null || val === undefined) {
    return "";
  }
  
  let stringVal = String(val);
  
  // Replace double quotes with escaped quotes
  if (stringVal.includes('"') || stringVal.includes(',') || stringVal.includes('\n') || stringVal.includes('\r')) {
    stringVal = stringVal.replace(/"/g, '""');
    return `"${stringVal}"`;
  }
  
  return stringVal;
}
