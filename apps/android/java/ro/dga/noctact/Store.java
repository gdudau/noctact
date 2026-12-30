package ro.dga.noctact;

import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteCursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteProgram;
import android.database.sqlite.SQLiteStatement;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** The SQLite file of the library. The tables and the questions belong to the page, the same ones as on a computer. */
final class Store {
  private final SQLiteDatabase db;

  Store(Context context) {
    db = context.openOrCreateDatabase("noctact.sqlite", Context.MODE_PRIVATE, null);
    db.setForeignKeyConstraintsEnabled(true);
  }

  private static void bind(SQLiteProgram program, JSONArray values) {
    for (int i = 0; i < values.length(); i++) {
      Object value = values.opt(i);
      if (value == null || value == JSONObject.NULL) program.bindNull(i + 1);
      else if (value instanceof Integer || value instanceof Long) program.bindLong(i + 1, ((Number) value).longValue());
      else if (value instanceof Number) program.bindDouble(i + 1, ((Number) value).doubleValue());
      else program.bindString(i + 1, value.toString());
    }
  }

  JSONArray rows(String sql, JSONArray values) throws JSONException {
    JSONArray rows = new JSONArray();
    // The usual query binds only texts, and a text is never equal to a number.
    try (Cursor cursor = db.rawQueryWithFactory((base, driver, table, query) -> {
      bind(query, values);
      return new SQLiteCursor(driver, table, query);
    }, sql, null, null)) {
      String[] names = cursor.getColumnNames();
      while (cursor.moveToNext()) {
        JSONObject row = new JSONObject();
        for (int i = 0; i < names.length; i++) row.put(names[i], value(cursor, i));
        rows.put(row);
      }
    }
    return rows;
  }

  private static Object value(Cursor cursor, int column) {
    switch (cursor.getType(column)) {
      case Cursor.FIELD_TYPE_INTEGER: return cursor.getLong(column);
      case Cursor.FIELD_TYPE_FLOAT: return cursor.getDouble(column);
      case Cursor.FIELD_TYPE_STRING: return cursor.getString(column);
      default: return JSONObject.NULL;
    }
  }

  JSONObject run(String sql, JSONArray values) throws JSONException {
    try (SQLiteStatement statement = db.compileStatement(sql)) {
      bind(statement, values);
      int changes = statement.executeUpdateDelete();
      try (SQLiteStatement last = db.compileStatement("SELECT last_insert_rowid()")) {
        return new JSONObject().put("changes", changes).put("lastInsertRowid", last.simpleQueryForLong());
      }
    }
  }

  String path(String id) {
    try (Cursor cursor = db.rawQuery("SELECT path FROM tracks WHERE id=CAST(? AS INTEGER)", new String[] {id})) {
      return cursor.moveToFirst() ? cursor.getString(0) : null;
    }
  }

  void close() {
    db.close();
  }
}
