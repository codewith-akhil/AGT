-- Add the two homepage product sections present in the reference storefront.
ALTER TABLE public.storefront_highlight_products
  DROP CONSTRAINT IF EXISTS storefront_highlight_products_section_type_check;

ALTER TABLE public.storefront_highlight_products
  ADD CONSTRAINT storefront_highlight_products_section_type_check
  CHECK (section_type IN (
    'featured',
    'hot-deals',
    'trending',
    'genz-zone'
  ));
