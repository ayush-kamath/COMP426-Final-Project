ALTER TABLE "ships" DROP CONSTRAINT "ships_end_in_bounds", ADD CONSTRAINT "ships_end_in_bounds" CHECK (
      (case when "orientation" = 'horizontal' then "start_column" else "start_row" end)
      + (case "ship_type" when 'carrier' then 5 when 'battleship' then 4 when 'cruiser' then 3 when 'submarine' then 1 else 2 end) <= 10
    );