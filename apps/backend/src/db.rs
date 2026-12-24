use sea_orm::{
    ConnectOptions, ConnectionTrait, Database, DatabaseBackend, DatabaseConnection,
    DbErr, ExecResult, FromQueryResult, Statement, Value,
};
use std::time::Duration;

pub type DbPool = DatabaseConnection;

pub async fn connect(database_url: &str) -> Result<DbPool, DbErr> {
    let mut opt = ConnectOptions::new(database_url.to_owned());
    opt.max_connections(10)
        .min_connections(1)
        .connect_timeout(Duration::from_secs(8))
        .acquire_timeout(Duration::from_secs(8))
        .sqlx_logging(false);
    Database::connect(opt).await
}

/// Execute a raw SQL statement (INSERT/UPDATE/DELETE) using SeaORM.
pub async fn exec<C>(db: &C, sql: &str, params: Vec<Value>) -> Result<ExecResult, DbErr>
where
    C: ConnectionTrait,
{
    let stmt = Statement::from_sql_and_values(DatabaseBackend::Postgres, sql.to_owned(), params);
    db.execute(stmt).await
}

/// Query many rows via SeaORM raw SQL + FromQueryResult.
pub async fn query_all<T, C>(db: &C, sql: &str, params: Vec<Value>) -> Result<Vec<T>, DbErr>
where
    T: FromQueryResult + Send + Sync,
    C: ConnectionTrait,
{
    let stmt = Statement::from_sql_and_values(DatabaseBackend::Postgres, sql.to_owned(), params);
    T::find_by_statement(stmt).all(db).await
}

/// Query one optional row via SeaORM raw SQL + FromQueryResult.
pub async fn query_one<T, C>(db: &C, sql: &str, params: Vec<Value>) -> Result<Option<T>, DbErr>
where
    T: FromQueryResult + Send + Sync,
    C: ConnectionTrait,
{
    let stmt = Statement::from_sql_and_values(DatabaseBackend::Postgres, sql.to_owned(), params);
    T::find_by_statement(stmt).one(db).await
}

/// Query a single scalar value from the first column of the first row.
pub async fn query_scalar<T, C>(db: &C, sql: &str, params: Vec<Value>) -> Result<Option<T>, DbErr>
where
    T: sea_orm::TryGetable + Sized + Send + Sync,
    C: ConnectionTrait,
{
    let stmt = Statement::from_sql_and_values(DatabaseBackend::Postgres, sql.to_owned(), params);
    let row = db.query_one(stmt).await?;
    match row {
        Some(r) => Ok(Some(r.try_get_by_index(0)?)),
        None => Ok(None),
    }
}

/// For cases where we need to run a query and ignore rows (returns Option<()>).
pub async fn query_one_raw_opt<C>(db: &C, sql: &str, params: Vec<Value>) -> Result<Option<sea_orm::QueryResult>, DbErr>
where
    C: ConnectionTrait,
{
    let stmt = Statement::from_sql_and_values(DatabaseBackend::Postgres, sql.to_owned(), params);
    db.query_one(stmt).await
}