import { Injectable } from '@nestjs/common';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

@Injectable()
export class PrescriptionStorageService {
  private readonly root = resolve(process.env.UPLOAD_STORAGE_PATH || './private-uploads');

  async write(key: string, contents: Buffer) {
    const target = this.pathFor(key);
    await mkdir(this.root, { recursive: true, mode: 0o700 });
    await writeFile(target, contents, { flag: 'wx', mode: 0o600 });
  }

  async read(key: string) {
    try {
      return await readFile(this.pathFor(key));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
      throw error;
    }
  }

  async remove(key: string) {
    try {
      await unlink(this.pathFor(key));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  private pathFor(key: string) {
    if (!/^[a-f0-9]{32}$/.test(key)) throw new Error('Invalid prescription storage key');
    return resolve(this.root, key);
  }
}
