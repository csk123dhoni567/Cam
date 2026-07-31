import { CrossingEventLog } from '../types';

export function exportCsv(logs: CrossingEventLog[], filenamePrefix = 'cctv_report') {
  let csv = 'Timestamp,Person ID,Direction,Confidence,Camera Name,Occupancy After\n';
  logs.forEach((log) => {
    csv += `"${log.timestamp}",${log.personId},"${log.direction}",${(log.confidence * 100).toFixed(1)}%,"${log.cameraName}",${log.occupancyAfter}\n`;
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportExcel(logs: CrossingEventLog[], filenamePrefix = 'cctv_report') {
  // Format as Excel-compatible TSV/XML structure
  let xml = '<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?>\n';
  xml += '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"\n';
  xml += ' xmlns:o="urn:schemas-microsoft-com:office:office"\n';
  xml += ' xmlns:x="urn:schemas-microsoft-com:office:excel"\n';
  xml += ' xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">\n';
  xml += '<Worksheet ss:Name="CCTV People Counter Logs"><Table>\n';

  // Header Row
  xml += '<Row>';
  xml += '<Cell><Data ss:Type="String">Timestamp</Data></Cell>';
  xml += '<Cell><Data ss:Type="String">Person ID</Data></Cell>';
  xml += '<Cell><Data ss:Type="String">Direction</Data></Cell>';
  xml += '<Cell><Data ss:Type="String">Confidence</Data></Cell>';
  xml += '<Cell><Data ss:Type="String">Camera Name</Data></Cell>';
  xml += '<Cell><Data ss:Type="String">Occupancy After</Data></Cell>';
  xml += '</Row>\n';

  logs.forEach((log) => {
    xml += '<Row>';
    xml += `<Cell><Data ss:Type="String">${log.timestamp}</Data></Cell>`;
    xml += `<Cell><Data ss:Type="Number">${log.personId}</Data></Cell>`;
    xml += `<Cell><Data ss:Type="String">${log.direction}</Data></Cell>`;
    xml += `<Cell><Data ss:Type="String">${(log.confidence * 100).toFixed(1)}%</Data></Cell>`;
    xml += `<Cell><Data ss:Type="String">${log.cameraName}</Data></Cell>`;
    xml += `<Cell><Data ss:Type="Number">${log.occupancyAfter}</Data></Cell>`;
    xml += '</Row>\n';
  });

  xml += '</Table></Worksheet></Workbook>';

  const blob = new Blob([xml], { type: 'application/vnd.ms-excel' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.xls`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportPdfReport(
  logs: CrossingEventLog[],
  title = 'AI CCTV Monitoring System - Foot Traffic Analytics Report'
) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  const totalIn = logs.filter((l) => l.direction === 'IN').length;
  const totalOut = logs.filter((l) => l.direction === 'OUT').length;
  const maxOccupancy = logs.reduce((max, l) => Math.max(max, l.occupancyAfter), 0);

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title}</title>
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; padding: 24px; color: #0f172a; line-height: 1.5; }
          .header { border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 20px; }
          .title { font-size: 20px; font-weight: bold; color: #1e3a8a; }
          .meta { font-size: 12px; color: #64748b; margin-top: 4px; }
          .summary-cards { display: flex; gap: 16px; margin-bottom: 24px; }
          .card { flex: 1; background: #f8fafc; border: 1px solid #e2e8f0; padding: 12px; rounded: 8px; }
          .card-title { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: bold; }
          .card-val { font-size: 22px; font-weight: bold; color: #0f172a; margin-top: 4px; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; }
          th { background: #f1f5f9; text-align: left; padding: 8px 12px; border-bottom: 2px solid #cbd5e1; }
          td { padding: 8px 12px; border-bottom: 1px solid #e2e8f0; }
          .badge-in { color: #059669; font-weight: bold; }
          .badge-out { color: #dc2626; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="title">${title}</div>
          <div class="meta">Generated on: ${new Date().toLocaleString()} | Total Logs: ${logs.length}</div>
        </div>

        <div class="summary-cards">
          <div class="card">
            <div class="card-title">Total Ingress (IN)</div>
            <div class="card-val" style="color:#059669;">+${totalIn}</div>
          </div>
          <div class="card">
            <div class="card-title">Total Egress (OUT)</div>
            <div class="card-val" style="color:#dc2626;">-${totalOut}</div>
          </div>
          <div class="card">
            <div class="card-title">Peak Occupancy</div>
            <div class="card-val">${maxOccupancy}</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Person ID</th>
              <th>Direction</th>
              <th>Confidence</th>
              <th>Camera Source</th>
              <th>Occupancy After</th>
            </tr>
          </thead>
          <tbody>
            ${logs
              .slice(0, 200)
              .map(
                (log) => `
              <tr>
                <td>${new Date(log.timestamp).toLocaleString()}</td>
                <td>#${log.personId}</td>
                <td><span class="${log.direction === 'IN' ? 'badge-in' : 'badge-out'}">${log.direction}</span></td>
                <td>${(log.confidence * 100).toFixed(1)}%</td>
                <td>${log.cameraName}</td>
                <td>${log.occupancyAfter}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>

        <script>
          window.onload = function() {
            window.print();
          };
        </script>
      </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
}
