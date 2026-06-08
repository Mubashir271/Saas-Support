-- Seed data for local development
INSERT INTO tenants (id, name, slug, plan) VALUES
  ('11111111-1111-1111-1111-111111111111', 'Acme Corp', 'acme', 'starter');

INSERT INTO bot_configs (tenant_id) VALUES
  ('11111111-1111-1111-1111-111111111111');

INSERT INTO widget_configs (tenant_id, bot_name, welcome_message) VALUES
  ('11111111-1111-1111-1111-111111111111', 'Acme Support', 'Hi! Welcome to Acme Corp support. How can I help?');
