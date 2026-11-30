using System;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Link.Dev.Portfolio.BLL.Helper
{
    public class DateOnlyJsonConverter : JsonConverter<DateOnly>
    {
        public override DateOnly Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
        {
            var value = reader.GetString();
            if (string.IsNullOrWhiteSpace(value))
            {
                return default;
            }

            // Support YYYY-MM by appending day 01
            if (value.Length == 7 && value[4] == '-' || (value.Length == 7 && value[4] == '/'))
            {
                value = $"{value}-01";
            }

            if (DateOnly.TryParse(value, CultureInfo.InvariantCulture, out var date))
            {
                return date;
            }

            if (DateTime.TryParse(value, CultureInfo.InvariantCulture, out var dt))
            {
                return DateOnly.FromDateTime(dt);
            }

            return default;
        }

        public override void Write(Utf8JsonWriter writer, DateOnly value, JsonSerializerOptions options)
        {
            writer.WriteStringValue(value.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture));
        }
    }
}
