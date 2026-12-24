import type {
  DetailLevel,
  MaterialPromptGoal,
  PromptLanguage,
  SampleImage,
  SubjectGroup,
  TargetModel,
  VideoAspectRatio,
  VideoTargetModel,
} from '../types';

export const VIDEO_TARGET_MODELS: Array<{
  id: VideoTargetModel;
  label: string;
  description: string;
}> = [
  {
    id: 'universal',
    label: 'Universal',
    description: 'Format naratif terstruktur yang kompatibel dengan beragam generator video AI.',
  },
  {
    id: 'veo',
    label: 'Veo',
    description: 'Deskripsi aksi sinematik, gerak kamera, pencahayaan, dan audio/dialog alami.',
  },
  {
    id: 'kling',
    label: 'Kling / Runway',
    description: 'Fokus pergerakan subjek halus, kontinuitas visual, dan instruksi kamera ringkas.',
  },
  {
    id: 'sora',
    label: 'Sora',
    description: 'Narasi visual kaya detail ruang, fisika gerakan, suasana, dan ritme adegan.',
  },
];

export const VIDEO_ASPECT_RATIOS: Array<{ id: VideoAspectRatio; label: string }> = [
  { id: '16:9', label: '16:9 Lanskap' },
  { id: '9:16', label: '9:16 Vertikal' },
  { id: '1:1', label: '1:1 Persegi' },
  { id: '4:5', label: '4:5 Feed' },
];

export const MATERIAL_GOALS: Array<{
  id: MaterialPromptGoal;
  label: string;
  description: string;
}> = [
  {
    id: 'comprehensive',
    label: 'Lengkap',
    description: 'Menyusun prompt utama menyeluruh beserta prompt visual dan pengembangan materi.',
  },
  {
    id: 'visual',
    label: 'Infografis',
    description: 'Fokus menghasilkan prompt gambar, poster, diagram, atau ilustrasi edukasi.',
  },
  {
    id: 'slide',
    label: 'Slide PPT',
    description: 'Fokus merancang prompt terstruktur untuk membuat deck presentasi dari materi.',
  },
  {
    id: 'teaching',
    label: 'Modul Ajar',
    description: 'Fokus membuat prompt instruksi untuk ringkasan, RPP/modul, kuis, atau skrip.',
  },
];

export const SUBJECT_GROUPS: Array<{ id: SubjectGroup; label: string }> = [
  { id: 'all', label: 'Semua Mapel' },
  { id: 'mipa', label: 'MIPA' },
  { id: 'bahasa', label: 'Bahasa' },
  { id: 'sosial', label: 'Sosial & Agama' },
  { id: 'praktik', label: 'Seni, TIK & Praktik' },
];

export const SAMPLE_IMAGES: SampleImage[] = [
  {
    id: 'school-matematika',
    title: 'Diskusi Geometri & Aljabar',
    category: 'Matematika',
    caption: 'Guru membimbing siswa memahami segitiga dan grafik di papan tulis kelas.',
    src: '/src/assets/images/school_matematika_1798065625835.jpg',
    aspectClass: 'aspect-[4/3]',
    suggestedNote:
      'Tonjolkan suasana belajar Matematika yang interaktif dengan diagram geometri yang rapi di papan tulis.',
    subjectGroup: 'mipa',
    visualKind: 'photo',
  },
  {
    id: 'school-ipa',
    title: 'Praktikum Mikroskop & Larutan',
    category: 'IPA / Sains',
    caption: 'Siswa mengenakan jas lab mengamati preparat dan mengukur cairan kimia aman.',
    src: '/src/assets/images/school_ipa_sains_1798065625870.jpg',
    aspectClass: 'aspect-[4/3]',
    suggestedNote:
      'Pertahankan pencahayaan laboratorium yang bersih dan fokus pada ketelitian siswa saat praktikum IPA.',
    subjectGroup: 'mipa',
    visualKind: 'photo',
  },
  {
    id: 'school-bahasa-indonesia',
    title: 'Presentasi Dongeng & Sastra',
    category: 'Bahasa Indonesia',
    caption: 'Siswa membacakan cerita rakyat Nusantara di depan teman sekelas dengan antusias.',
    src: '/src/assets/images/school_bahasa_indonesia_1798065624655.jpg',
    aspectClass: 'aspect-[4/3]',
    suggestedNote:
      'Soroti ekspresi percaya diri siswa bercerita dan nuansa hangat ruang kelas Bahasa Indonesia.',
    subjectGroup: 'bahasa',
    visualKind: 'photo',
  },
  {
    id: 'school-informatika',
    title: 'Kolaborasi Coding di Lab Komputer',
    category: 'Informatika / TIK',
    caption: 'Siswa berdiskusi menyusun logika blok visual dan kode program di layar desktop.',
    src: '/src/assets/images/school_informatika_1798065627213.jpg',
    aspectClass: 'aspect-[4/3]',
    suggestedNote:
      'Fokus pada kolaborasi dua siswa menghadapi monitor pemrograman di laboratorium komputer sekolah.',
    subjectGroup: 'praktik',
    visualKind: 'photo',
  },
  {
    id: 'school-seni-budaya',
    title: 'Melukis Motif Batik Nusantara',
    category: 'Seni Budaya',
    caption: 'Siswa mewarnai kain batik dan sketsa flora menggunakan kuas serta palet warna.',
    src: '/src/assets/images/school_seni_budaya_1798065627791.jpg',
    aspectClass: 'aspect-[4/3]',
    suggestedNote:
      'Tonjolkan tekstur kain batik, cahaya jendela studio seni, dan ketekunan siswa berkarya.',
    subjectGroup: 'praktik',
    visualKind: 'photo',
  },
  {
    id: 'school-pjok',
    title: 'Latihan Bola Voli & Pemanasan',
    category: 'PJOK / Penjaskes',
    caption: 'Aktivitas olahraga tim dan peregangan bersama guru di lapangan sekolah cerah.',
    src: '/src/assets/images/school_pjok_1798065627815.jpg',
    aspectClass: 'aspect-[4/3]',
    suggestedNote:
      'Tangkap energi gerak siswa saat passing voli di bawah sinar matahari pagi lapangan sekolah.',
    subjectGroup: 'praktik',
    visualKind: 'photo',
  },
  {
    id: 'school-bahasa-inggris',
    title: 'Percakapan & Kamus Kosakata',
    category: 'Bahasa Inggris',
    caption: 'Ilustrasi edukasi dialog sapaan, buku kamus terbuka, globe, dan latihan listening.',
    src: '/assets/school/bahasa-inggris.svg',
    aspectClass: 'aspect-[4/3]',
    suggestedNote:
      'Kembangkan ilustrasi ini menjadi adegan kelas Bahasa Inggris dengan siswa berdialog menggunakan kartu kosakata.',
    subjectGroup: 'bahasa',
    visualKind: 'illustration',
  },
  {
    id: 'school-bahasa-daerah',
    title: 'Aksara & Sastra Lokal Nusantara',
    category: 'Bahasa Daerah',
    caption: 'Ilustrasi naskah gulung tradisional, pena bambu, dan motif kawung klasik.',
    src: '/assets/school/bahasa-daerah.svg',
    aspectClass: 'aspect-[4/3]',
    suggestedNote:
      'Ubah menjadi visual pembelajaran menulis aksara daerah yang hangat, autentik, dan berwawasan budaya.',
    subjectGroup: 'bahasa',
    visualKind: 'illustration',
  },
  {
    id: 'school-fisika',
    title: 'Optik Prisma & Spektrum Cahaya',
    category: 'Fisika',
    caption: 'Visualisasi pembiasan cahaya melalui prisma kaca, lintasan orbit, dan bandul.',
    src: '/assets/school/fisika.svg',
    aspectClass: 'aspect-[4/3]',
    suggestedNote:
      'Jadikan prompt video eksperimen optik Fisika dengan pembiasan sinar pelangi yang jernih dan edukatif.',
    subjectGroup: 'mipa',
    visualKind: 'illustration',
  },
  {
    id: 'school-kimia',
    title: 'Reaksi Larutan & Struktur Molekul',
    category: 'Kimia',
    caption: 'Ilustrasi labu erlenmeyer, tabung reaksi berwarna, dan jaringan ikatan heksagonal.',
    src: '/assets/school/kimia.svg',
    aspectClass: 'aspect-[4/3]',
    suggestedNote:
      'Bangun adegan visual pembelajaran Kimia tentang perubahan warna larutan di meja praktikum modern.',
    subjectGroup: 'mipa',
    visualKind: 'illustration',
  },
  {
    id: 'school-biologi',
    title: 'Jaringan Daun, Sel & Heliks DNA',
    category: 'Biologi',
    caption: 'Ilustrasi botani daun, struktur inti sel, dan pita DNA ganda bernuansa hijau.',
    src: '/assets/school/biologi.svg',
    aspectClass: 'aspect-[4/3]',
    suggestedNote:
      'Terjemahkan menjadi prompt edukasi Biologi yang menyoroti fotosintesis dan struktur sel tumbuhan.',
    subjectGroup: 'mipa',
    visualKind: 'illustration',
  },
  {
    id: 'school-pai',
    title: 'Tadarus Al-Quran & Akhlak Mulia',
    category: 'Pendidikan Agama (PAI)',
    caption: 'Ilustrasi mushaf di atas rehal kayu berbingkai lengkung geometris islami.',
    src: '/assets/school/pai.svg',
    aspectClass: 'aspect-[4/3]',
    suggestedNote:
      'Kembangkan menjadi adegan siswa mengaji dan berdiskusi nilai akhlak mulia di mushola sekolah yang tenang.',
    subjectGroup: 'sosial',
    visualKind: 'illustration',
  },
  {
    id: 'school-ppkn',
    title: 'Musyawarah & Nilai Pancasila',
    category: 'PPKn / Pancasila',
    caption: 'Ilustrasi perisai dan timbangan keadilan sebagai simbol demokrasi serta persatuan.',
    src: '/assets/school/ppkn.svg',
    aspectClass: 'aspect-[4/3]',
    suggestedNote:
      'Buat visual kegiatan diskusi kelas demokratis untuk pembelajaran PPKn dan gotong royong.',
    subjectGroup: 'sosial',
    visualKind: 'illustration',
  },
  {
    id: 'school-ips',
    title: 'Peta Kepulauan Nusantara & Budaya',
    category: 'IPS',
    caption: 'Ilustrasi peta Indonesia dengan penanda wilayah dan kompas orientasi arah.',
    src: '/assets/school/ips.svg',
    aspectClass: 'aspect-[4/3]',
    suggestedNote:
      'Ubah menjadi adegan siswa mempelajari keragaman wilayah Nusantara di depan peta besar kelas.',
    subjectGroup: 'sosial',
    visualKind: 'illustration',
  },
  {
    id: 'school-sejarah',
    title: 'Candi Nusantara & Linimasa Sejarah',
    category: 'Sejarah',
    caption: 'Ilustrasi siluet candi berundak saat senja lengkap dengan garis kronologi masa.',
    src: '/assets/school/sejarah.svg',
    aspectClass: 'aspect-[4/3]',
    suggestedNote:
      'Susun prompt sinematik Sejarah yang menampilkan arsitektur candi klasik untuk materi peradaban.',
    subjectGroup: 'sosial',
    visualKind: 'illustration',
  },
  {
    id: 'school-geografi',
    title: 'Bentuk Muka Bumi & Globe',
    category: 'Geografi',
    caption: 'Ilustrasi pegunungan bertingkat, garis kontur hijau, dan bola dunia.',
    src: '/assets/school/geografi.svg',
    aspectClass: 'aspect-[4/3]',
    suggestedNote:
      'Kembangkan menjadi prompt visual lapisan relief bumi dan iklim dalam pelajaran Geografi.',
    subjectGroup: 'sosial',
    visualKind: 'illustration',
  },
  {
    id: 'school-ekonomi',
    title: 'Literasi Keuangan & Grafik Usaha',
    category: 'Ekonomi',
    caption: 'Ilustrasi grafik pertumbuhan ekonomi, koin tabungan, dan tren pasar sederhana.',
    src: '/assets/school/ekonomi.svg',
    aspectClass: 'aspect-[4/3]',
    suggestedNote:
      'Adaptasi menjadi visual koperasi siswa atau simulasi manajemen usaha dalam pelajaran Ekonomi.',
    subjectGroup: 'sosial',
    visualKind: 'illustration',
  },
  {
    id: 'school-prakarya',
    title: 'Anyaman Bambu & Kerajinan Tangan',
    category: 'Prakarya & Kewirausahaan',
    caption: 'Ilustrasi keranjang anyaman, gerabah, penggaris kayu, dan peralatan kreatif.',
    src: '/assets/school/prakarya.svg',
    aspectClass: 'aspect-[4/3]',
    suggestedNote:
      'Jadikan prompt workshop siswa membuat kerajinan daur ulang dan produk kewirausahaan sekolah.',
    subjectGroup: 'praktik',
    visualKind: 'illustration',
  },
];

export const TARGET_MODELS: Array<{ id: TargetModel; label: string; description: string }> = [
  {
    id: 'universal',
    label: 'Universal',
    description: 'Format naratif fleksibel yang cocok untuk berbagai model AI modern.',
  },
  {
    id: 'midjourney',
    label: 'Midjourney',
    description: 'Frasa deskriptif presisi dengan parameter rasio dan gaya siap pakai.',
  },
  {
    id: 'imagen',
    label: 'Imagen',
    description: 'Kalimat bahasa alami utuh dari subjek, latar, cahaya, hingga tekstur.',
  },
  {
    id: 'flux',
    label: 'Flux / SDXL',
    description: 'Deskripsi material dan optik kamera realistis dengan struktur padat.',
  },
];

export const PROMPT_LANGUAGES: Array<{ id: PromptLanguage; label: string }> = [
  { id: 'id', label: 'Indonesia' },
  { id: 'both', label: 'Keduanya' },
  { id: 'en', label: 'Inggris' },
];

export const DETAIL_LEVELS: Array<{ id: DetailLevel; label: string }> = [
  { id: 'detailed', label: 'Detail Penuh' },
  { id: 'concise', label: 'Ringkas' },
  { id: 'cinematic', label: 'Sinematik' },
];

export const RUBRIC_CRITERIA = [
  {
    number: '01',
    title: 'Komposisi & Framing',
    weight: '20%',
    description:
      'Menilai penempatan subjek utama, keseimbangan ruang negatif, garis pengarah, keselarasan rule of thirds, dan kebersihan tepi bingkai dari elemen pengganggu.',
    promptRole: 'Diterjemahkan menjadi sudut pengambilan, penataan foreground/background, dan rasio aspek.',
  },
  {
    number: '02',
    title: 'Pencahayaan & Eksposur',
    weight: '20%',
    description:
      'Membaca arah sumber cahaya, kualitas bayangan (keras atau lembut), kontras dinamis, detail di area terang dan gelap, serta keakuratan suhu warna.',
    promptRole: 'Diterjemahkan menjadi tipe pencahayaan spesifik seperti side window light atau blue hour.',
  },
  {
    number: '03',
    title: 'Warna & Harmoni',
    weight: '20%',
    description:
      'Mengevaluasi kesatuan palet warna dominan, kontras komplementer, keseimbangan saturasi, dan konsistensi color grading terhadap suasana yang dibangun.',
    promptRole: 'Diterjemahkan menjadi deskripsi palet warna dan karakter grading tonal.',
  },
  {
    number: '04',
    title: 'Ketajaman & Kualitas Teknis',
    weight: '20%',
    description:
      'Memeriksa ketepatan titik fokus, detail tekstur permukaan, kontrol noise, distorsi lensa, serta potensi cacat visual jika gambar berasal dari AI.',
    promptRole: 'Diterjemahkan menjadi detail tekstur, kualitas optik, serta daftar negative prompt.',
  },
  {
    number: '05',
    title: 'Daya Tarik Visual & Konsep',
    weight: '20%',
    description:
      'Mengukur kejelasan cerita visual, kekuatan emosi atau kesan komersial, orisinalitas ide, dan kemampuan gambar menahan perhatian pemirsa.',
    promptRole: 'Diterjemahkan menjadi suasana, gaya artistik, dan referensi medium.',
  },
];
