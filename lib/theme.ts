export const THEME_KEY = "stigmergy:tema";

/**
 * Dijalankan di <head> sebelum halaman digambar. Memakai pilihan yang tersimpan di
 * perangkat ini; jika belum pernah memilih, mengikuti pengaturan sistem.
 */
export const themeScript = `(function(){var t;try{t=localStorage.getItem("${THEME_KEY}")}catch(e){}if(t!=="dark"&&t!=="light")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.setAttribute("data-theme",t)})()`;
