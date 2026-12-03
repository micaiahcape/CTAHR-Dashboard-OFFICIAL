import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faDownload } from '@fortawesome/free-solid-svg-icons'
import styles from "@/css/download.module.css"


export default function DataDownload ({rawDataRows, aggRows} : {rawDataRows: any, aggRows: Array<Record<string, any>>[]}) {
    
    function buildCsvFromRows(rowsForCsv: any[]) {
        if (rowsForCsv.length === 0) return "";
        const cols = Object.keys(rowsForCsv[0])
        const escape = (v: unknown) => {
            const s = String(v ?? "");
            return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        };
        return [cols.join(","), ...rowsForCsv.map((r) => cols.map((c) => escape(r[c])).join(","))].join("\n");
    }
    
    function triggerCsvDownload(filename: string, contents: string) {
        const blob = new Blob(["\uFEFF" + contents.replace(/\n/g, "\r\n")], {
            type: "text/csv;charset=utf-8;",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    }
    
    const handleDownload = () => {
        // mat
        const csv = buildCsvFromRows(aggRows);
        triggerCsvDownload(`output.csv`, csv);
    };

    const safe = (s: string) => s.replace(/[^\w\-]+/g, "_");

    return (
        <div className={styles["download-body"]}>
            <div className={styles["download-menu"]}>
                <p className={styles["preview-text"]}>CSV Preview</p>
                <div className={styles["table-wrapper"]}>
                    <table className={styles["data-table"]}>
                        <thead>
                            <tr>{Object.keys(aggRows[0]).map((key: any) => (<th className={styles["table-header"]}>{safe(key)}</th>))}</tr>
                        </thead>
                        <tbody>
                            {aggRows.map((row: any, index: number) => (
                                <tr key={index}>
                                    {Object.keys(row).map((key: string) => (
                                        <td className={styles["table-content"]}>{row[key]}</td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
            <div className={styles["download-btn"]}>
                <div className={styles["download-icon-holder"]}>
                    <FontAwesomeIcon icon={faDownload} className={styles["download-icon"]}/>
                </div>
                <p className={styles["download-text"]} onClick={() => handleDownload()}>Download data</p>
                
            </div>
        </div>
    )
}