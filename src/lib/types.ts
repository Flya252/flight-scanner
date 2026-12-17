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
  /** Live (Google Flights) extras. */
  airlineLogo?: string;
  legs?: Leg[];
  layovers?: Layover[];
  /** SerpApi token for loading booking sites and their prices (one-way live results only). */
  bookingToken?: string;
};

export type Leg = {
  from: string;
  fromName?: string;
  to: string;
  toName?: string;
  departAt: string;
  arriveAt: string;
  airline: string;
  airlineLogo?: string;
  flightNumber?: string;
  airplane?: string;
  durationMin?: number;
  legroom?: string;
  travelClass?: string;
  overnight?: boolean;
};

export type Layover = { airport: string; name?: string; durationMin?: number; overnight?: boolean };

/** A site you can book a live fare through, with its price. */
export type BookingOption = {
  seller: string;
  isAirline: boolean;
  logos: string[];
  price?: number;
  title?: string;
  features: string[];
  baggage: string[];
  /** Google's booking redirect. When postData is set it must be sent as a form POST. */
  url: string;
  postData?: string;
  phone?: string;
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
