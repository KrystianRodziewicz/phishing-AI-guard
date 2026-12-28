export interface BrandDefinition {
  readonly token: string;
  readonly name: string;
  readonly officialDomains: readonly string[];
}

// Small, manually maintained list; not a complete domain ownership registry.
// Sources and limitations: detection-ml/REAL_BRANDS.md.
export const BRANDS: readonly BrandDefinition[] = [
  { token: "demobank", name: "DemoBank", officialDomains: ["demobank.example"] },
  { token: "paypal", name: "PayPal", officialDomains: ["paypal.com", "paypal.me", "paypalobjects.com"] },
  {
    token: "allegro",
    name: "Allegro",
    officialDomains: [
      "allegro.pl", "allegro.cz", "allegrogroup.com", "allegrolokalnie.pl",
      "allegro.eu", "allegro.sk", "allegro.hu",
    ],
  },
  {
    token: "inpost",
    name: "InPost",
    officialDomains: [
      "inpost.pl", "inpost.eu", "inpostpay.pl", "inpost.it", "inpost.co.uk",
    ],
  },
];
