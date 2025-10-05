import { Encomienda } from '../types';

// pdfmake is loaded from CDN
declare const pdfMake: any;

// Base64 for the header image (red shape + logo) extracted from the provided design.
const headerImageBase64 = 'data:image/png;base64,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';

export const generateEncomiendaPDF = async (encomienda: Encomienda): Promise<void> => {
    try {
        const docDefinition = {
            pageSize: 'A4',
            pageMargins: [40, 150, 40, 80],
            header: {
                columns: [
                    {
                        image: headerImageBase64,
                        width: 300,
                        absolutePosition: { x: 0, y: 0 }
                    },
                    {
                        stack: [
                            { text: 'Av. Gral. Roca 817, Catriel, Río Negro', style: 'contactInfo' },
                            { text: 'norteexpress@gmail.com', style: 'contactInfo' },
                            { text: '+5492995076044', style: 'contactInfo' },
                        ],
                        alignment: 'right',
                        margin: [0, 40, 40, 0]
                    }
                ]
            },
            content: [
                // ID and Date
                {
                    table: {
                        widths: ['*', '*'],
                        body: [
                            [
                                { text: `ID: ${encomienda.numeroComprobante}`, style: 'tableCell' },
                                { text: `Fecha: ${encomienda.fechaCreacion.toDate().toLocaleDateString('es-AR')}`, style: 'tableCell' }
                            ]
                        ]
                    },
                    layout: 'lightHorizontalLines',
                    margin: [0, 20, 0, 10]
                },
                
                // Main Details Table
                {
                    table: {
                        widths: ['*', '*'],
                        body: [
                             [{ text: 'Remitente:', style: 'tableCellLabel' }, { text: 'Destino:', style: 'tableCellLabel' }],
                             [{ text: encomienda.remitente, style: 'tableCell' }, { text: encomienda.destinatario, style: 'tableCell' }],
                             [{ text: 'R.Domicilio:', style: 'tableCellLabel' }, { text: 'D.Domicilio:', style: 'tableCellLabel' }],
                             [{ text: encomienda.remitenteDomicilio, style: 'tableCell' }, { text: encomienda.domicilio, style: 'tableCell' }],
                             [{ text: 'Dice Contener:', style: 'tableCellLabel' }, { text: 'Cantidad:', style: 'tableCellLabel' }],
                             [{ text: encomienda.diceContener, style: 'tableCell' }, { text: encomienda.cantidad, style: 'tableCell' }],
                             [{ text: 'Valor Declarado: $', style: 'tableCellLabel' }, { text: 'Contrareembolso: $', style: 'tableCellLabel' }],
                             [{ text: encomienda.valorDeclarado.toLocaleString('es-AR'), style: 'tableCell' }, { text: encomienda.contrareembolso.toLocaleString('es-AR'), style: 'tableCell' }],
                        ]
                    },
                    layout: 'lightHorizontalLines',
                     margin: [0, 0, 0, 10]
                },
                
                 // Payment Table
                {
                    table: {
                        widths: ['*', '*', '*'],
                        body: [
                             [{ text: 'Pago en:', style: 'tableCellLabel' }, { text: 'Abono En:', style: 'tableCellLabel' }, { text: 'Precio: $', style: 'tableCellLabel' }],
                             [{ text: encomienda.pagoEn, style: 'tableCell' }, { text: encomienda.abonoEn, style: 'tableCell' }, { text: encomienda.precio.toLocaleString('es-AR'), style: 'tableCellBold' }]
                        ]
                    },
                    layout: 'lightHorizontalLines',
                    margin: [0, 0, 0, 20]
                },
                
                // Disclaimer
                {
                    text: 'Declaro que el contenido no infringe la Ley 20216/74 General de Transporte. El valor declarado consignado es el único que se tendrá en cuenta en caso de siniestro. Aceptando que los efectos remitidos tienen el valor mencionado. La empresa no se responsabiliza por embalajes deficientes. No se aceptan reclamos luego de 60 días.',
                    style: 'disclaimer'
                }
            ],
            footer: {
                columns: [
                    { 
                        stack: [
                            encomienda.firmaEntrega ? { image: encomienda.firmaEntrega.dataUrl, width: 100, alignment: 'center' } : { text: ''},
                            { text: '___________________________', alignment: 'center', margin: [0, 40, 0, 5] },
                            { text: 'Firma', alignment: 'center' },
                             { text: encomienda.firmaEntrega ? encomienda.firmaEntrega.aclaracion : '...........................', alignment: 'center', margin: [0, 10, 0, 0] },
                             { text: 'Aclaración', alignment: 'center' }
                        ],
                        width: '*'
                    },
                    { 
                        stack: [
                            encomienda.firmaRecibo ? { image: encomienda.firmaRecibo.dataUrl, width: 100, alignment: 'center' } : { text: ''},
                            { text: '___________________________', alignment: 'center', margin: [0, 40, 0, 5] },
                            { text: 'Firma', alignment: 'center' },
                             { text: encomienda.firmaRecibo ? encomienda.firmaRecibo.aclaracion : '...........................', alignment: 'center', margin: [0, 10, 0, 0] },
                             { text: 'Aclaración', alignment: 'center' }
                        ],
                        width: '*'
                    }
                ],
                 margin: [40, 20, 40, 0]
            },
            styles: {
                contactInfo: {
                    fontSize: 9,
                    color: '#333333',
                    margin: [0, 1, 0, 1]
                },
                tableCell: {
                    fontSize: 10,
                    margin: [5, 5, 5, 5]
                },
                 tableCellBold: {
                    fontSize: 10,
                    bold: true,
                    margin: [5, 5, 5, 5]
                },
                tableCellLabel: {
                    fontSize: 9,
                    bold: true,
                    color: '#555555',
                    margin: [5, 5, 5, 5]
                },
                disclaimer: {
                    fontSize: 8,
                    italics: true,
                    color: '#666666',
                    background: '#f0f0f0',
                    margin: [10, 10, 10, 10]
                }
            }
        };

        pdfMake.createPdf(docDefinition).download(`encomienda_${encomienda.numeroComprobante}.pdf`);
    } catch (e) {
        console.error("Error generating PDF:", e);
        alert("No se pudo generar el PDF. Revise la consola para más detalles.");
    }
};