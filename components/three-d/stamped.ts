// Browsers are told to keep the 3D's files, so a changed file needs a new address: each folder's carries a stamp made from
// what is in it (next.config.mjs). Without one a phone went on showing an old picture under a name that had stayed the same.

const STAMPS: Record<string, string> = JSON.parse(process.env.NEXT_PUBLIC_THREE_D || '{}');

/** The address of a file under public/three-d. */
export const stamped = (folder: string, file: string) => `/three-d/${folder}/${file}${STAMPS[folder] ? `?v=${STAMPS[folder]}` : ''}`;
