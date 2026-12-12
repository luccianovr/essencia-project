-- Esquema completo + carga inicial del catálogo (proyecto Supabase nuevo).
-- Ejecutar una vez en el SQL editor. Re-ejecutable: no duplica productos.
-- Escrituras: sin policies de INSERT/UPDATE/DELETE; sólo el service role (servidor) escribe.

begin;

create table if not exists public.products (
  id            text primary key check (id ~ '^[a-z0-9-]+$'),
  brand         text not null,
  name          text not null,
  description   text not null,
  price         integer not null check (price >= 0),
  volume        integer not null check (volume > 0),
  concentration text not null check (concentration in ('EDP','EDT')),
  image         text,
  emoji         text,
  categories    text[] not null
                check (cardinality(categories) > 0 and categories <@ array['hombre','mujer','unisex']::text[]),
  stock_count   integer not null default 0 check (stock_count >= 0),
  is_new        boolean not null default false
);

alter table public.products enable row level security;

drop policy if exists "public read products" on public.products;
create policy "public read products" on public.products
  for select to anon, authenticated using (true);

insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

insert into public.products
  (id, brand, name, description, price, volume, concentration, image, emoji, categories, stock_count, is_new)
values
  ('dior-sauvage', 'Dior', 'Sauvage', 'Las Notas de Salida son bergamota, mandarina y elemí; la Nota de Corazón es sándalo; las Notas de Fondo son incienso de olíbano (franquincienso), haba tonka y vainilla.', 15000, 25, 'EDP', '/images/sauvage.png', null, array['hombre'], 3, false),
  ('chanel-bleu', 'Chanel', 'Bleu', 'Las Notas de Salida son Ralladura de limón, bergamota, menta y abrótano; las Notas de Corazón son lavanda, piña, geranio y notas verdes; las Notas de Fondo son sándalo, cedro, Amberwood, Iso E Super y haba tonka.', 15000, 25, 'EDP', '/images/chanel-bleu.png', null, array['hombre'], 1, false),
  ('acqua-profondo', 'Acqua Di Gio Profondo', 'Profondo', 'Las Notas de Salida son notas marinas, Aquozone, bergamota y mandarina verde; las Notas de Corazón son romero, lavanda, ciprés y resina almáciga del lentisco; las Notas de Fondo son Notas minerales, almizcle, pachulí y ámbar.', 15000, 25, 'EDP', '/images/profondo.png', null, array['hombre'], 15, false),
  ('black-opium-yves-saint-laurent', 'Yves Saint Laurent', 'Black Opium', 'Notas de salida son pera, pimienta rosa y flor de azahar del naranjo. Notas de corazón son café, jazmín y almendra amarga. Notas de fondo son vainilla, pachulí y cedro.', 15000, 25, 'EDP', '/images/black-opium.png', null, array['mujer'], 6, false),
  ('ralph-lauren-ralph', 'Ralph Lauren', 'Ralph Lauren Ralph', 'Hojas de manzano,mandarina italiana,osmanto japonés. Fresia amarilla,magnolia y boronia parda. Notas de Fondo son almizcle e iris blanco.', 15000, 25, 'EDP', '/images/ralph-ralp.png', null, array['mujer'], 6, false),
  ('212-sexy-carolina-herrera', 'Carolina Herrera', '212 Sexy', 'Las Notas de Salida son pimienta rosa, mandarina y bergamota; las Notas de Corazón son algodón de azúcar, gardenia, flores, pelargonio y rosa; las Notas de Fondo son vainilla, almizcle, sándalo, caramelo, pachulí y violeta.2', 15000, 25, 'EDP', '/images/212-sexy.png', null, array['mujer'], 5, false),
  ('tommy-hilfiger-impact', 'Tommy Hilfiger', 'Impact', 'La Nota de Salida es elemí; la Nota de Corazón es madera de oud; las Notas de Fondo son gamuza y vainilla.im', 15000, 25, 'EDP', '/images/impact.png', null, array['hombre'], 4, false),
  ('valentino-born-in-roma', 'Valentino', 'Born in Roma', 'La Nota de Salida es vainilla; la Nota de Corazón es lavanda; la Nota de Fondo es vetiver.', 15000, 25, 'EDP', '/images/born-in-roma.png', null, array['hombre'], 11, false),
  ('one-million-paco-rabanne', 'Paco Rabanne', 'One Million', 'La fragrancia contiene nardos, notas solares, sal, aceite de Monoi, ámbar gris, cuero, cachemira, ládano y pino.', 15000, 25, 'EDP', '/images/one-million.png', null, array['hombre'], 11, false),
  ('armani-code-giorgio-armani', 'Giorgio Armani', 'Armani Code', 'Las Notas de Salida son bergamota y hojas del bergamoto; las Notas de Corazón son iris, aldehídos, esclarea y raíz de lirio; las Notas de Fondo son haba tonka y cedro.', 15000, 25, 'EDP', '/images/armani-code.png', null, array['hombre'], 11, false),
  ('bad-boy-carolina-herrera', 'Carolina Herrera', 'Bad Boy', 'Las Notas de Salida son pimienta blanca, bergamota y pimienta rosa; las Notas de Corazón son cedro y esclarea; las Notas de Fondo son haba tonka y cacao.', 15000, 25, 'EDP', '/images/bad-boy.png', null, array['hombre'], 11, false),
  ('bharara-king', 'Bharara', 'King', 'Las Notas de Salida son naranja, bergamota y limón (lima ácida); la Nota de Corazón es notas afrutadas; las Notas de Fondo son vainilla, almizcle blanco y ámbar.', 15000, 25, 'EDP', '/images/king.png', null, array['hombre'], 11, false),
  ('angel-mugler-thierry-mugler', 'Thierry Mugler', 'Angel Mugler', 'Las Notas de Salida son algodón de azúcar, coco, casis (grosellero negro), melón, jazmín, bergamota, piña y mandarina; las Notas de Corazón son miel, bayas rojas, zarzamora (frambuesa negra), ciruela, chabacano, jazmín, durazno (melocotón), nuez moscada, alcaravea, orquídea, rosa y lirio de los valles (muguete); las Notas de Fondo son pachulí, chocolate, caramelo, vainilla, haba tonka, ámbar, almizcle y sándalo.', 15000, 25, 'EDP', '/images/angel-mugler.png', null, array['mujer'], 11, false),
  ('janeiro-pink-68', 'Sol Janeiro', 'Sol Janeiro Pink 68', 'En Brasil, un secreto de belleza esencial es ser "cheirosa" (sheh-ro-zah), lo que significa oler siempre delicioso. Vibrante e inesperado, este aroma afrutado-floral ofrece una tentación transportiva a través de los abundantes jardines soleados de Río. Este aroma inmersivo se besa de alegría y siempre es acogedor.', 6000, 25, 'EDP', '/images/sol-janeiro-pink-68.png', null, array['mujer'], 11, false),
  ('acqua-di-gio-tradition', 'Giorgio Armani', 'Acqua Di Gio Tradition', 'Define la masculinidad con una mezcla de notas marinas, cítricas (bergamota, limón) y un fondo amaderado suave.', 15000, 25, 'EDP', '/images/acqua-di-gio-tradition.png', null, array['hombre'], 11, false),
  ('le-male-jpg', 'Jean Paul Gaultier', 'Le Male', 'Una fragancia que evoca la elegancia y sofisticación del hombre moderno, con notas de salida frescas y un fondo amaderado.', 15000, 25, 'EDP', '/images/le-male.png', null, array['hombre'], 11, false),
  ('black-xs-paco-rabanne', 'Paco Rabanne', 'Black XS', 'Una fragancia que combina notas de frutas frescas con un fondo amaderado y especiado.', 15000, 25, 'EDP', '/images/black-xs-paco-rabanne.png', null, array['mujer'], 11, false),
  ('lacoste-pure', 'Lacoste', 'Lacoste Pure', 'Una fragancia fresca y energizante que combina notas cítricas con un fondo amaderado.', 6000, 25, 'EDP', '/images/lacoste-pure.png', null, array['hombre'], 11, false),
  ('212-vip-carolina-herrera', 'Carolina Herrera', '212 VIP', 'Una fragancia que captura la esencia de la vida nocturna de Nueva York, con notas de ron, maracuyá y vainilla.', 15000, 25, 'EDP', '/images/212-vip-carolina-herrera.png', null, array['hombre'], 11, false),
  ('212-vip-black-carolina-herrera', 'Carolina Herrera', '212 VIP Black', 'Fragancia masculina de la familia olfativa Aromática Fougère. Lanzada en 2017 y creada por los perfumistas Carlos Benaïm y Anne Flipo, es un aroma audaz, magnético y sofisticado, ideal para la noche y climas fríos.', 15000, 25, 'EDP', '/images/212-vip-black-carolina-herrera.png', null, array['hombre'], 11, false),
  ('azzaro-most-wanted', 'Azzaro', 'Most Wanted', 'Fragancia intensa y adictiva que destaca por su carácter dulce y especiado con un fondo profundo y masculino', 15000, 25, 'EDP', '/images/azzaro-most-wanted.png', null, array['hombre'], 11, false),
  ('idole-lancome', 'Lancôme', 'Idole', 'Fragancia moderna de la familia olfativa Chipre Floral. Se caracteriza por ser un aroma limpio, fresco y luminoso, diseñado para mujeres empoderadas y decididas.', 15000, 25, 'EDP', '/images/idole-lancome.png', null, array['mujer'], 15, true),
  ('vs-velvet-petals', 'Victoria Secret', 'VS Velvet Petals', 'Aroma dulce, cálido y floral. Se destaca por su combinación de notas de glaseado de almendras y flores exuberantes, dejando una sensación cremosa, romántica y envolvente en la piel.', 6000, 25, 'EDP', '/images/vs-velvet-petals.png', null, array['mujer'], 15, true),
  ('212-rose-carolina-herrera', 'Carolina Herrera', '212 Rose', 'Floral Frutal. Su aroma es efervescente, sofisticado y fresco, con un toque dulce y jugoso muy característico.', 15000, 25, 'EDP', '/images/212-rose-carolina-herrera.png', null, array['mujer'], 15, true),
  ('moschino-toy-2-bubble-gum', 'Moschino', 'Toy 2 Bubble Gum', 'Una fragancia dulce y jugosa que combina notas de frutas frescas con un fondo amaderado.', 15000, 25, 'EDT', '/images/moschino-toy-2-bubble-gum.png', null, array['mujer'], 15, true),
  ('212-mujer-nyc-carolina-herrera', 'Carolina Herrera', '212 Mujer NYC', 'Una fragancia fresca y energizante que combina notas cítricas con un fondo amaderado.', 15000, 25, 'EDT', '/images/212-mujer-nyc-carolina-herrera.png', null, array['mujer'], 15, true),
  ('yves-saint-laurent-hombre', 'Yves Saint Laurent', 'Hombre', 'Una fragancia masculina y moderna que combina notas cítricas con un fondo amaderado.', 15000, 25, 'EDP', '/images/yves-saint-laurent-hombre.png', null, array['hombre'], 15, true),
  ('scandal-pour-homme-jean-paul-gaultier', 'Jean Paul Gaultier', 'Scandal Pour Homme', 'Las Notas de Salida son mandarina y esclarea; las Notas de Corazón son caramelo y haba tonka; la Nota de Fondo es vetiver.', 15000, 25, 'EDT', '/images/scandal-pour-homme-jean-paul-gaultier.png', null, array['hombre'], 15, true),
  ('eros-versace', 'Versace', 'Eros', 'Combina un frescor inicial vibrante con una base cálida y cremosa, destacando por su alta concentración y duración excepcional en la piel', 15000, 25, 'EDP', '/images/eros-versace.png', null, array['hombre'], 15, true),
  ('polo-blue-ralph-lauren', 'Ralph Lauren', 'Polo Blue', 'Una fragancia fresca y energizante que combina notas cítricas con un fondo amaderado.', 15000, 25, 'EDP', '/images/polo-blue-ralph-lauren.png', null, array['hombre'], 11, true),
  ('cloud-pink-ag', 'Ariana Grande', 'Cloud Pink', 'Mezcla jugosas frutas y bayas con un corazón cremoso de coco y orquídea de vainilla, asentándose en una base cálida y adictiva de praliné y maderas ambarinas.', 15000, 25, 'EDP', '/images/cloud-pink-ag.png', null, array['mujer'], 11, true),
  ('one-million-royale-paco-rabanne', 'Paco Rabanne', 'One Million Royale', 'Se caracteriza por ser un aroma atrevido, elegante y con una gran fijación, ideal para destacar en eventos nocturnos o climas frescos.', 15000, 25, 'EDP', '/images/one-million-royal.png', null, array['hombre'], 11, true),
  ('invictus-victory-paco-rabanne', 'Paco Rabanne', 'Invictus Victory', 'Es una fragancia masculina intensa y seductora, lanzada en 2021, que pertenece a la familia olfativa Ámbar. Destaca por su contraste entre una frescura brillante y una base cálida y dulce, siendo ideal para las noches y las estaciones frías', 15000, 25, 'EDP', '/images/invictus-victory.png', null, array['hombre'], 11, true),
  ('invictus-edt-paco-rabanne', 'Paco Rabanne', 'Invictus', 'Las Notas de Salida son notas marinas, toronja (pomelo) y mandarina; las Notas de Corazón son hoja de laurel y jazmín; las Notas de Fondo son ámbar gris, madera de gaiac, musgo de roble y pachulí.', 15000, 25, 'EDT', '/images/invictus-edt.png', null, array['hombre'], 11, true),
  ('azzaro-by-night', 'Azzaro', 'By Night', 'Las Notas de Salida son canela, mandarina, lavanda y limón (lima ácida); las Notas de Corazón son notas afrutadas, incienso, comino y cedro rojo; las Notas de Fondo son tabaco, vainilla, cedro, cuero, benjuí, Iso E Super, ciprés y pachulí.', 15000, 25, 'EDP', '/images/azzaro-by-night.png', null, array['hombre'], 11, true),
  ('armani-stronger-with-you', 'Armani', 'Stronger With You', 'Se destacan por su irresistible acorde de castaña, vainilla y un toque aromático, lo que los convierte en perfumes ideales para climas fríos o salidas nocturnas', 15000, 25, 'EDT', '/images/armani-stronger-with-you.png', null, array['hombre'], 11, true),
  ('invictus-platinum-paco-rabanne', 'Paco Rabanne', 'Invictus Platinum', 'Destaca por un intenso frescor mentolado que combina notas cítricas, aromáticas y un fondo amaderado. Es ideal para hombres jóvenes y dinámicos que buscan un aroma versátil para el día a día.', 15000, 25, 'EDP', '/images/invictus-platinum.png', null, array['hombre'], 11, true),
  ('creed-aventus', 'Creed', 'Aventus', 'Icónico perfume de nicho para hombres lanzado en 2010 por la casa Creed. Conocido por su aroma afrutado y amaderado, destaca por sus notas de piña, bergamota, abedul y almizcle.', 20000, 25, 'EDP', '/images/creed-aventus.png', null, array['hombre'], 11, true),
  ('halloween-man', 'Halloween', 'Man', 'Es una fragancia oriental amaderada para hombres lanzada en 2012. Destaca por su aroma dulce, fresco y especiado, ideal para climas fríos y uso nocturno.', 15000, 25, 'EDT', '/images/halloween-man.png', null, array['hombre'], 11, true),
  ('sweet-tooth-caramel', 'Sweet Tooth', 'Caramel', 'Sofisticada fragancia ámbar avainillada lanzada en 2023. Evoluciona desde un inicio cítrico-almendrado hacia un corazón de chocolate oscuro, asentándose en una base cálida y cremosa de caramelo, sándalo y pachulí.', 15000, 25, 'EDP', '/images/sweet-caramel.png', null, array['mujer'], 11, true),
  ('good-girl-carlina-herrera', 'Carlina Herrera', 'Good Girl', 'Fragancia oriental floral que celebra la dualidad de la mujer moderna: elegante y sofisticada, pero también audaz, sensual y misteriosa. Es famoso por su icónico frasco con forma de tacón de aguja y su aroma dulce y duradero.', 15000, 25, 'EDP', '/images/good-girl.png', null, array['mujer'], 11, true),
  ('nuit-tresor-lancome', 'Lancôme', 'La Nuit Tresor', 'Concebida como una poción de amor moderna, destaca por ser intensa, dulce, misteriosa y con un toque floral.', 15000, 25, 'EDP', '/images/nuit-tresor.png', null, array['mujer'], 11, true),
  ('coco-chanel-mademoiselle', 'Chanel', 'Coco Mademoiselle', 'Perfume floral oriental vibrante y sofisticado. Creado en 2001 por Jacques Polge, captura el espíritu rebelde y audaz de la joven modista. Destaca por su aroma de naranja viva, su corazón de rosa y jazmín, y un fondo duradero de pachulí y vainilla.', 15000, 25, 'EDP', '/images/coco-made.png', null, array['mujer'], 11, true),
  ('acqua-di-gio-parfum', 'Armani', 'Acqua di Gio Parfum', 'De la familia Amaderada Acuática, lanzada en 2023 y creada por el maestro perfumista Alberto Morillas. Combina la icónica frescura marina de la línea con un fondo oscuro, ahumado y sofisticado.', 15000, 25, 'EDP', '/images/aqua-di-gio-parfum.png', null, array['hombre'], 11, true),
  ('polo-sport-ralph-lauren', 'Ralph Lauren', 'Polo Sport', 'Es un clásico atemporal de la perfumería masculina, famoso por su energía y frescura. Lanzado en 1994 y creado por Harry Fremont, pertenece a la familia olfativa Aromática Verde. Es la fragancia perfecta para el hombre activo, ideal para el uso diario o el gimnasio gracias a sus vibrantes notas.', 15000, 25, 'EDP', '/images/polo-sport.png', null, array['hombre'], 11, true)

on conflict (id) do nothing;

commit;
