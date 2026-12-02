import getpass
import psycopg

pw = getpass.getpass("Database password: ")
try:
    with psycopg.connect(
        host="aws-0-eu-west-1.pooler.supabase.com",
        port=5432,
        dbname="postgres",
        user="postgres.faomisnldjxannqydyzo",
        password=pw,
        sslmode="require",
        connect_timeout=10,
    ) as c:
        print("CONNECTED", c.execute("select 1").fetchone())
except Exception as e:
    print(type(e).__name__, str(e)[:160])