from urllib.parse import urlparse
from uuid import UUID

from app.config import Settings
from app.main import LeadService, process_pending_leads


DEV_PROJECT_REF = "faomisnldjxannqydyzo"


def _validate_dev_settings(settings: Settings) -> None:
    if not settings.supabase_url:
        raise RuntimeError("Supabase URL is missing.")
    if urlparse(settings.supabase_url).hostname != f"{DEV_PROJECT_REF}.supabase.co":
        raise RuntimeError("Supabase URL is not the approved dev project.")
    if settings.supabase_service_role_key is None:
        raise RuntimeError("Supabase service key is missing.")
    if settings.supabase_db_url is None:
        raise RuntimeError("Supabase database URL is missing.")
    if DEV_PROJECT_REF not in settings.supabase_db_url.get_secret_value():
        raise RuntimeError("Database URL is not the approved dev project.")


def _get_test_agency_id(service: LeadService) -> UUID:
    response = (
        service.repository.client.table("agencies")
        .select("id")
        .eq("name", "Test Agency A")
        .limit(2)
        .execute()
    )
    if not response.data or len(response.data) != 1:
        raise RuntimeError("Expected exactly one dev test agency.")
    agency_id = UUID(response.data[0]["id"])

    deployment = (
        service.repository.client.table("deployment_settings")
        .select("agency_id")
        .eq("agency_id", str(agency_id))
        .eq("singleton", True)
        .maybe_single()
        .execute()
    )
    if deployment is None or not deployment.data:
        raise RuntimeError("Test Agency A is not the active deployment agency.")
    return agency_id


def main() -> int:
    service = None
    try:
        settings = Settings()
        _validate_dev_settings(settings)
        service = LeadService(settings)
        agency_id = _get_test_agency_id(service)
        processed = process_pending_leads(service, agency_id)
        print(f"Processed {processed} pending lead(s).")
        return 0
    except Exception as error:
        print(f"Pending lead processing failed ({type(error).__name__}).")
        return 1
    finally:
        if service is not None:
            service.close()


if __name__ == "__main__":
    raise SystemExit(main())
