// Mode manual: menyusun prompt dari isian pengguna, tanpa AI.
type Field = [name: string, label: string, placeholder: string, long?: boolean];

const FORMS: Record<string, { title: string; note: string; fields: Field[] }> = {
  '/api/analyze': {
    title: 'Isi Karakter Secara Manual',
    note: 'Foto tidak dianalisis. Prompt disusun dari isian Anda.',
    fields: [
      ['title', 'Nama tokoh', 'Contoh: Bu Sari, guru IPA'],
      ['age', 'Usia', 'Contoh: 30 tahun'],
      ['look', 'Ciri wajah dan tubuh', 'Contoh: wajah bulat, berkacamata', true],
      ['clothes', 'Pakaian', 'Contoh: batik biru, hijab putih'],
      ['pose', 'Ekspresi dan pose', 'Contoh: tersenyum sambil menunjuk papan tulis'],
      ['style', 'Gaya gambar', 'Contoh: ilustrasi 3D kartun'],
    ],
  },
  '/api/analyze-location': {
    title: 'Isi Lokasi Secara Manual',
    note: 'Foto tidak dianalisis. Prompt disusun dari isian Anda.',
    fields: [
      ['title', 'Tempat', 'Contoh: ruang kelas SD'],
      ['mood', 'Suasana', 'Contoh: ceria dan rapi'],
      ['light', 'Pencahayaan', 'Contoh: cahaya pagi dari jendela'],
      ['time', 'Waktu', 'Contoh: pagi hari'],
      ['props', 'Benda penting', 'Contoh: papan tulis, globe, rak buku', true],
      ['style', 'Gaya gambar', 'Contoh: ilustrasi 3D kartun'],
    ],
  },
  '/api/analyze-material': {
    title: 'Isi Materi Secara Manual',
    note: 'Berkas tidak dibaca. Tempel RINGKASAN materi dan POIN PENTING-nya, bukan seluruh isi dokumen.',
    fields: [
      ['title', 'Judul materi', 'Contoh: Fotosintesis'],
      ['audience', 'Sasaran belajar', 'Contoh: siswa kelas 4 SD'],
      ['summary', 'Ringkasan materi', 'Tempel ringkasan materi di sini', true],
      ['points', 'Poin penting (satu per baris)', 'Poin 1\nPoin 2\nPoin 3', true],
      ['style', 'Gaya gambar', 'Contoh: infografik ilustrasi cerah'],
    ],
  },
};

export const punyaModeManual = (url: string): boolean => url in FORMS;

function tampilkanForm(url: string, alasan: string): Promise<Record<string, string> | null> {
  const { title, note, fields } = FORMS[url];
  const dialog = document.createElement('dialog');
  dialog.className = 'form-manual';
  dialog.setAttribute('aria-label', title);

  const form = document.createElement('form');
  form.method = 'dialog';
  const add = <K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, text = '') => {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.appendChild(el);
    return el;
  };

  add(form, 'h2', title);
  add(form, 'p', `${alasan} ${note}`);
  for (const [name, label, placeholder, long] of fields) {
    const wrap = add(form, 'label', label);
    const input = document.createElement(long ? 'textarea' : 'input');
    input.name = name;
    input.placeholder = placeholder;
    input.required = name === 'title' || name === 'summary';
    if (input instanceof HTMLTextAreaElement) input.rows = 3;
    wrap.appendChild(input);
  }
  const actions = add(form, 'div');
  const cancel = add(actions, 'button', 'Batal');
  cancel.type = 'button';
  cancel.onclick = () => dialog.close('batal');
  const ok = add(actions, 'button', 'Buat Prompt');
  ok.type = 'submit';
  ok.value = 'buat';

  dialog.appendChild(form);
  document.body.appendChild(dialog);
  dialog.showModal();

  return new Promise((resolve) => {
    dialog.addEventListener('close', () => {
      const data = Object.fromEntries(
        [...new FormData(form)].map(([k, v]) => [k, String(v).trim()]),
      );
      dialog.remove();
      resolve(dialog.returnValue === 'buat' ? data : null);
    });
  });
}

const gabung = (parts: Array<[string, string | undefined]>): string =>
  parts
    .filter(([, value]) => value)
    .map(([label, value]) => (label ? `${label}: ${value}` : value))
    .join('. ') + '.';

const NEG_ID = 'buram, resolusi rendah, anatomi cacat, teks rusak, watermark';
const NEG_EN = 'blurry, low resolution, deformed anatomy, garbled text, watermark';

function promptGambar(id: string, en: string) {
  return {
    mainIndonesian: id,
    mainEnglish: en,
    enhancedIndonesian: `${id} Detail tinggi, komposisi seimbang, warna harmonis.`,
    enhancedEnglish: `${en} Highly detailed, balanced composition, harmonious colors.`,
    shortIndonesian: id,
    shortEnglish: en,
    negativeIndonesian: NEG_ID,
    negativeEnglish: NEG_EN,
  };
}

function hasil(url: string, v: Record<string, string>, catatan: string) {
  const summary = 'Prompt disusun manual dari isian Anda, tanpa analisis AI. Isian tidak diterjemahkan.';

  if (url === '/api/analyze') {
    const id = gabung([['Karakter', v.title], ['Usia', v.age], ['Ciri', v.look], ['Pakaian', v.clothes], ['Ekspresi dan pose', v.pose], ['Gaya gambar', v.style], ['Catatan', catatan]]);
    const en = gabung([['Character', v.title], ['Age', v.age], ['Features', v.look], ['Outfit', v.clothes], ['Expression and pose', v.pose], ['Art style', v.style], ['Note', catatan]]);
    return {
      title: v.title,
      category: 'Karakter (manual)',
      summary,
      overallScore: 0,
      gradeLabel: 'Tidak dinilai',
      scores: [],
      visualBreakdown: { subject: [v.title, v.age, v.look, v.clothes].filter(Boolean).join(', '), setting: '-', lighting: '-', camera: '-', mood: v.pose || '-', style: v.style || '-', colorPalette: [] },
      strengths: [],
      improvements: [],
      prompts: promptGambar(id, en),
    };
  }

  if (url === '/api/analyze-location') {
    const id = gabung([['Latar tempat', v.title], ['Suasana', v.mood], ['Pencahayaan', v.light], ['Waktu', v.time], ['Benda penting', v.props], ['Gaya gambar', v.style], ['Catatan', catatan]]);
    const en = gabung([['Location', v.title], ['Atmosphere', v.mood], ['Lighting', v.light], ['Time', v.time], ['Key props', v.props], ['Art style', v.style], ['Note', catatan]]);
    return {
      title: v.title,
      category: 'Lokasi (manual)',
      summary,
      details: { settingType: v.title, architectureOrNature: '-', timeOfDay: v.time || '-', lighting: v.light || '-', weatherAndAtmosphere: v.mood || '-', keyProps: v.props || '-', cameraPerspective: '-', colorPalette: [] },
      prompts: promptGambar(id, en),
    };
  }

  const points = (v.points || '').split('\n').map((p) => p.trim()).filter(Boolean);
  const isiId = gabung([['Materi', v.title], ['Sasaran', v.audience], ['Ringkasan', v.summary], ['Poin penting', points.join('; ')], ['Catatan', catatan]]);
  const isiEn = gabung([['Topic', v.title], ['Audience', v.audience], ['Summary', v.summary], ['Key points', points.join('; ')], ['Note', catatan]]);
  const gaya = v.style || 'ilustrasi edukatif yang jelas';
  return {
    title: v.title,
    documentType: 'Materi (manual)',
    audience: v.audience || '-',
    summary: v.summary,
    keyPoints: points,
    concepts: [],
    visualSuggestions: [],
    prompts: {
      mainIndonesian: `Buat konten edukasi berdasarkan data berikut. ${isiId}`,
      mainEnglish: `Create educational content from the following. ${isiEn}`,
      visualIndonesian: `Buat gambar bergaya ${gaya} yang menjelaskan materi ini. ${isiId}`,
      visualEnglish: `Create an image in this style: ${gaya}. It should explain the topic. ${isiEn}`,
      teachingIndonesian: `Susun penjelasan mengajar yang runtut dan mudah dipahami. ${isiId}`,
      teachingEnglish: `Write a clear, step-by-step teaching explanation. ${isiEn}`,
      shortIndonesian: gabung([['Materi', v.title], ['Poin', points.join('; ')]]),
      shortEnglish: gabung([['Topic', v.title], ['Points', points.join('; ')]]),
      negativeIndonesian: NEG_ID,
      negativeEnglish: NEG_EN,
    },
  };
}

const json = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

export async function modeManual(url: string, init: RequestInit, alasan: string): Promise<Response> {
  const values = await tampilkanForm(url, alasan);
  if (!values) return json({ error: 'Pengisian manual dibatalkan.' }, 400);
  const body = typeof init.body === 'string' ? JSON.parse(init.body) : {};
  return json(hasil(url, values, String(body.userNote || '').trim()));
}
