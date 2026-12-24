// Berkas .doc lama hanya bisa dibaca di versi server.
export default class WordExtractor {
  async extract(_input: unknown): Promise<{ getBody(): string }> {
    throw new Error('DOC_TIDAK_DIDUKUNG');
  }
}
