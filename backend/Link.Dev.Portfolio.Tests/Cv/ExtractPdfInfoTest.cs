using System;
using System.IO;
using UglyToad.PdfPig;
using Xunit;
using Xunit.Abstractions;

namespace Link.Dev.Portfolio.Tests.Cv
{
    public class ExtractPdfInfoTest
    {
        private readonly ITestOutputHelper _output;

        public ExtractPdfInfoTest(ITestOutputHelper output)
        {
            _output = output;
        }

        [Fact]
        public void ExtractAllPdfs()
        {
            string[] files = new[]
            {
                @"M:\photos\INFO\Private\Mohammed Zaghloul Rashad Alarabi.pdf",
                @"M:\photos\INFO\Private\Muhammad Zaghloul Rashad Ibrahim.pdf",
                @"M:\photos\INFO\Private\Muhammad Zaghloul Rashad.pdf",
                @"M:\photos\INFO\Mohammed Zaghloul Resume.pdf"
            };

            foreach (var file in files)
            {
                if (!File.Exists(file))
                {
                    _output.WriteLine($"FILE NOT FOUND: {file}");
                    continue;
                }

                _output.WriteLine($"=================================================");
                _output.WriteLine($"FILE: {file}");
                _output.WriteLine($"=================================================");

                using var pdf = PdfDocument.Open(file);
                foreach (var page in pdf.GetPages())
                {
                    _output.WriteLine($"--- Page {page.Number} ---");
                    _output.WriteLine(page.Text);
                }
            }
        }
    }
}
