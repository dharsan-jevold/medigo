import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PrescriptionStorageService } from './prescription-storage.service';

describe('PrescriptionStorageService', () => {
  const originalStoragePath = process.env.UPLOAD_STORAGE_PATH;
  let storagePath: string;
  let storage: PrescriptionStorageService;

  beforeEach(async () => {
    storagePath = await mkdtemp(join(tmpdir(), 'medigo-prescriptions-'));
    process.env.UPLOAD_STORAGE_PATH = storagePath;
    storage = new PrescriptionStorageService();
  });

  afterEach(async () => {
    await rm(storagePath, { recursive: true, force: true });
    if (originalStoragePath === undefined) delete process.env.UPLOAD_STORAGE_PATH;
    else process.env.UPLOAD_STORAGE_PATH = originalStoragePath;
  });

  it('writes and reads files by generated opaque storage keys', async () => {
    const key = 'a'.repeat(32);
    const contents = Buffer.from('synthetic prescription bytes');

    await storage.write(key, contents);

    expect(await storage.read(key)).toEqual(contents);
    await storage.remove(key);
    expect(await storage.read(key)).toBeUndefined();
  });

  it('rejects storage keys that could escape the private directory', async () => {
    await expect(storage.read('../outside')).rejects.toThrow('Invalid prescription storage key');
  });
});
