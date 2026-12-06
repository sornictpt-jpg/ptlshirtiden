export type SexOption = 'ชาย' | 'หญิง';
export type PersonOption = 'บุคลากรโรงพยาบาล' | 'บุคคลภายนอก';
export type StatusOption = 'จอง' | 'รอรับเสื้อ';

export interface ShirtBooking {
  idshirt: string;
  fullname: string;
  sex: SexOption;
  mobile: string;
  person: PersonOption;
  dept: string;
  size: string;
  numshirt: number;
  money: number;
  status: StatusOption;
  notedate: string;
  file: string;
  fileName?: string;
  ect?: string;
}

export interface ShirtHistoryItem {
  idshirt: string;
  fullname: string;
  size: string;
  numshirt: number;
}

export interface SizeOptionItem {
  size: string;
  chest: string;
}

export interface AppConfigResponse {
  depts: string[];
  sizes: SizeOptionItem[];
  nextId: string;
  pricePerShirt: number;
  sourceMode?: 'gas' | 'local';
  gasUrl?: string;
  deptMessage?: string;
}

export interface BookingPayload {
  fullname: string;
  sex: SexOption;
  mobile: string;
  person: PersonOption;
  dept: string;
  ect?: string;
  size: string;
  numshirt: number;
  status?: StatusOption;
  notedate?: string;
  fileData?: string;
  fileName?: string;
  mimeType?: string;
}
