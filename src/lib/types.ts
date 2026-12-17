export type FareOption = {
  id: string;
  source: 'cached' | 'live';
  origin: string;
  destination: string;
  departAt: string;
  returnAt?: string;
  price: number;
  airline: string;
  flightNumber?: string;
  stops: number;
  durationMin?: number;
  bookingUrl: string;
  /** Secondary link, e.g. Google Flights for live prices. */
  altUrl?: string;
  foundAt?: string;
};

export interface FareQuery {
  origin: string;
  destination?: string;
  /** YYYY-MM or YYYY-MM-DD */
  departMonthOrDate: string;
  returnMonthOrDate?: string;
  oneWay: boolean;
  direct?: boolean;
  limit?: number;
}

export interface FareProvider {
  pricesForDates(q: FareQuery): Promise<FareOption[]>;
}

export type PairError = { pair: string; message: string };

/** Bad input from the user: maps to HTTP 400. */
export class InputError extends Error {
  name = 'InputError';
}
