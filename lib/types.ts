export type TourCard = {
  slug: string; title: string; category: string; duration: string; location: string;
  price: number; regularPrice: number; image: string; summary: string; featured: boolean;
};
export type Tour = TourCard & {
  gallery: string[]; description: string; highlights: string[]; included: string[]; excluded: string[];
  itinerary: { title: string; details: string }[]; published: boolean;
};
export type Settings = {
  phone: string; whatsapp: string; email: string; address: string; tagline: string;
  heroTitle: string; heroAccent: string; heroText: string;
  heroSlides: { image: string; caption: string }[];
  destinations: { name: string; image: string; category: string }[];
  gallery: string[]; whyUs: string[];
  reviews: { name: string; city: string; text: string; rating: number }[];
  social: { instagram?: string; facebook?: string; youtube?: string };
  policies: Policies;
};
export type Policies = { privacy: string; terms: string; refund: string };
export type Category = { id: string; name: string };
export type Site = { settings: Settings; categories: Category[]; tours: TourCard[] };
export type Enquiry = {
  id: string; name: string; phone: string; email: string; tour: string; travelDate: string; people: string;
  message: string; status: 'new' | 'contacted' | 'confirmed' | 'closed'; note: string; createdAt: string;
};
