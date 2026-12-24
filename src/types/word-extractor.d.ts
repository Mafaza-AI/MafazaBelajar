declare module 'word-extractor' {
  interface ExtractedDocument {
    getBody(): string;
    getHeaders?(options?: { includeFooters?: boolean }): string;
    getFootnotes?(): string;
    getEndnotes?(): string;
    getTextboxes?(): string;
  }

  class WordExtractor {
    extract(input: string | Buffer): Promise<ExtractedDocument>;
  }

  export default WordExtractor;
}
