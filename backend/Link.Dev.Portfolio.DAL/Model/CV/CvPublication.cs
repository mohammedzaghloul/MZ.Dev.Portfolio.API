using Link.Dev.Profolie.DAL.Model;
using System.ComponentModel.DataAnnotations.Schema;

namespace Link.Dev.Portfolio.DAL.Model.CV
{
    public class CvPublication : ModelBase
    {
        public string Text { get; set; } = null!;

        [ForeignKey("CvProfile")]
        public int CvProfileId { get; set; }
        public CvProfile CvProfile { get; set; } = null!;
    }
}
