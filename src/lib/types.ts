export type FareOption = {
  id: string;
  source: 'live';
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
  foundAt?: string;
  /** Destination city and country when the airport isn't in our list (Google explore results). */
  destCity?: string;
  destCountry?: string;
  /** The price is a return trip Google assumed (one week), not one-way. */
  assumedReturn?: boolean;
  /** Picture of the destination (Google explore results). */
  image?: string;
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

export type PairError = { pair: string; message: string };

/** Bad input from the user: maps to HTTP 400. */
export class InputError extends Error {
  name = 'InputError';
}
