-- Raise the coupon price for the spring 2027 round from 50 to 100 kr.
-- Coupons already submitted keep the price stored on each ticket.
update public.tipset_rounds
set price_sek = 100
where name = '50/50-tipset våren 2027';
