ALTER TABLE mf_users ADD COLUMN currency text NOT NULL DEFAULT 'BYN'
    CHECK (currency IN ('BYN', 'USD', 'EUR', 'PLN', 'RUB'));

CREATE TABLE mf_material_prices (
    user_id uuid NOT NULL REFERENCES mf_users(user_id) ON DELETE CASCADE,
    material_key text NOT NULL CHECK (char_length(material_key) BETWEEN 1 AND 160),
    unit text NOT NULL CHECK (unit IN ('m', 'm2', 'sheet')),
    amount numeric(15,6) NOT NULL CHECK (amount >= 0 AND amount <> 'NaN'::numeric),
    currency text NOT NULL CHECK (currency IN ('BYN', 'USD', 'EUR', 'PLN', 'RUB')),
    name text NOT NULL CHECK (char_length(name) <= 240),
    article text NOT NULL CHECK (char_length(article) <= 120),
    PRIMARY KEY (user_id, material_key)
);

CREATE TABLE mf_pricing_exchange_rates (
    rate_date date PRIMARY KEY,
    rates jsonb NOT NULL CHECK (jsonb_typeof(rates) = 'object')
);
