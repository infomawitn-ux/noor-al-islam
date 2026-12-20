// Tests assert Arabic text: pin the "phone language" to Arabic unless a test changes it.
Object.defineProperty(globalThis.navigator, 'language', { value: 'ar', configurable: true });
