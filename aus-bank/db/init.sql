-- AUS BANK — PostgreSQL bootstrap
-- ---------------------------------------------------------------------------
-- Tables, indexes and constraints are created automatically by Hibernate
-- (spring.jpa.hibernate.ddl-auto=update) and the demo dataset is inserted by
-- the Java DataSeeder on first startup. You only need to create the database.
--
-- Run one of the following BEFORE starting the backend:
--
--   psql -U postgres -f db/init.sql
--
-- or interactively:
--
--   psql -U postgres -c "CREATE DATABASE ausbank;"
--
-- Connection defaults used by the backend (override with environment variables):
--   SPRING_DATASOURCE_URL      jdbc:postgresql://localhost:5432/ausbank
--   SPRING_DATASOURCE_USERNAME postgres
--   SPRING_DATASOURCE_PASSWORD tiger
-- ---------------------------------------------------------------------------

CREATE DATABASE ausbank
  WITH ENCODING 'UTF8'
       TEMPLATE template0;

-- Optional: a dedicated application role instead of using the superuser.
-- CREATE ROLE ausbank WITH LOGIN PASSWORD 'ausbank';
-- GRANT ALL PRIVILEGES ON DATABASE ausbank TO ausbank;
