import type { ChefId } from '../../core/economy';
import type { PersonLook } from './Person';

// How each famous chef of the collection looks (always the same, unlike random staff).
export const CHEF_LOOKS: Record<ChefId, PersonLook> = {
  selim: { skin: 0xf3c29b, hair: 0x262626, hairStyle: 'short', female: false, scarf: 0xd8452b },
  giulia: { skin: 0xffdcbf, hair: 0x3a2a1e, hairStyle: 'ponytail', female: true, scarf: 0x3a9a4a },
  amelie: { skin: 0xffdcbf, hair: 0xe8b84a, hairStyle: 'bob', female: true, scarf: 0x2f5fb0 },
  karim: { skin: 0xb07a52, hair: 0x262626, hairStyle: 'short', female: false, scarf: 0xe0a020 },
  priya: { skin: 0xd9a27a, hair: 0x262626, hairStyle: 'long', female: true, scarf: 0xd0408a },
  malee: { skin: 0xf3c29b, hair: 0x262626, hairStyle: 'bun', female: true, scarf: 0x8a4fc0 },
  kenji: { skin: 0xffdcbf, hair: 0x262626, hairStyle: 'short', female: false, scarf: 0x24346a },
  lucas: { skin: 0xd9a27a, hair: 0x6b4630, hairStyle: 'short', female: false, scarf: 0x2fa04a },
  sofia: { skin: 0xd9a27a, hair: 0x3a2a1e, hairStyle: 'long', female: true, scarf: 0xe0503f },
  jordan: { skin: 0x82573a, hair: 0x3a2a1e, hairStyle: 'short', female: false, scarf: 0x3d86d8 },
  // The second chef of each city: they differ from the first ten by facial hair, glasses, age and hair.
  emre: { skin: 0xf3c29b, hair: 0x3a2a1e, hairStyle: 'short', female: false, scarf: 0x1fa8a0, facial: 'moustache' },
  marco: { skin: 0xd9a27a, hair: 0xc4c4c4, hairStyle: 'short', female: false, scarf: 0x8c1d2b, facial: 'beard' },
  chloe: { skin: 0xffdcbf, hair: 0x8a3a24, hairStyle: 'bun', female: true, scarf: 0xf08fb0, glasses: 'round' },
  nour: { skin: 0xb07a52, hair: 0x262626, hairStyle: 'short', female: false, scarf: 0x12806a, glasses: 'square' },
  arjun: { skin: 0xd9a27a, hair: 0x262626, hairStyle: 'short', female: false, scarf: 0xf08a1c, facial: 'beard' },
  ploy: { skin: 0xf3c29b, hair: 0x262626, hairStyle: 'ponytail', female: true, scarf: 0x22b8d4 },
  haruka: { skin: 0xffdcbf, hair: 0x262626, hairStyle: 'bob', female: true, scarf: 0x7a8f2a, glasses: 'round' },
  bruna: { skin: 0x82573a, hair: 0x3a2a1e, hairStyle: 'long', female: true, scarf: 0xf2d21e },
  diego: { skin: 0xd9a27a, hair: 0x262626, hairStyle: 'short', female: false, scarf: 0x9a3b1a, facial: 'moustache' },
  grace: { skin: 0x9a6a46, hair: 0xc9c9c9, hairStyle: 'bob', female: true, scarf: 0x7fd6a0, glasses: 'square' },
};

// The gold band on the toque of the chef on duty.
export const DUTY_TOQUE_BAND = 0xe8b53a;
