const starts=(bytes,signature)=>signature.every((value,index)=>bytes[index]===value);
const ascii=(bytes,start,end)=>String.fromCharCode(...bytes.slice(start,end));
export function imageExtension(mime, bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 12) return null;
  if (mime === 'image/jpeg' && starts(bytes,[0xff,0xd8,0xff])) return 'jpg';
  if (mime === 'image/png' && starts(bytes,[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])) return 'png';
  if (mime === 'image/webp' && ascii(bytes,0,4)==='RIFF' && ascii(bytes,8,12)==='WEBP') return 'webp';
  if (mime === 'image/avif' && ascii(bytes,4,8)==='ftyp' && ['avif','avis'].includes(ascii(bytes,8,12))) return 'avif';
  return null;
}
