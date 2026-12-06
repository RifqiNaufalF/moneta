begin;
alter table public.wallets add column if not exists icon text
  check (icon in ('card','cash','phone','bank','wallet','savings','work','coins'));
alter table public.wallets drop constraint if exists wallets_color_check;
alter table public.wallets add constraint wallets_color_check check
  (color in ('#E3F54C','#FF72AD','#39FFF3','#A897F2','#60A5FA','#34D399','#FB923C','#FB7185'));
commit;
