import { Directory, File, Paths } from 'expo-file-system';

// Yang disimpan hanya nama file, karena iOS bisa memindahkan folder aplikasi saat diperbarui.
const dir = new Directory(Paths.document, 'foto');
const stateFile = new File(Paths.document, 'feed.json');

export async function init() {
  if (!dir.exists) dir.create({ intermediates: true });
}
export async function put(name: string, base64: string) {
  const f = new File(dir, name);
  if (!f.exists) f.create();
  await f.write(base64, { encoding: 'base64' });
}
export const read = (name: string) => new File(dir, name).base64();
export const uri = (name: string) => new File(dir, name).uri;
export async function remove(name: string) {
  const f = new File(dir, name);
  if (f.exists) f.delete();
}
export async function loadState(): Promise<string | null> {
  return stateFile.exists ? stateFile.text() : null;
}
export async function saveState(json: string) {
  if (!stateFile.exists) stateFile.create();
  stateFile.writeSync(json);
}
/** Pemilih galeri memberi salinan sementara, jadi cukup dipindahkan. */
export async function putFile(name: string, source: { uri: string }) {
  await new File(source.uri).move(new File(dir, name));
}
export const fileUri = (name: string) => new File(dir, name).uri;
